import type {
  ErrorCode,
  PluginMethod,
  PluginRequest,
  PluginResponse,
} from 'text-to-design-shared';
import { PLUGIN_TIMEOUT_MS } from 'text-to-design-shared';
import { BridgeError } from './core/bridge-error';
import { error, log, warn } from './logger';

export type { PluginMethod };

type Pending = {
  id: string;
  method: PluginMethod;
  resolve: (data: unknown) => void;
  reject: (err: Error) => void;
  timer: NodeJS.Timeout;
  waitBinary: boolean;
  binaryCount: number;
  buffers: Buffer[];
  /** 二进制响应 meta 帧中的结构数据(bytes 已被 UI 剥离) */
  data?: unknown;
  /** 请求发出时刻,用于统计耗时 */
  startedAt: number;
  /** 客户端取消传播:MCP tools/call 的 AbortSignal 联动清理 */
  abort?: { signal: AbortSignal; listener: () => void };
  /** 命中的错误码降为 warn,不记 error 级上报(用于兼容旧插件的可选能力) */
  silentErrorCodes?: readonly ErrorCode[];
  /**
   * node_op 的子操作名(reparent/remove/clone/...)。聚合方法名本身不区分根因,
   * 失败行带上它 + 引擎 message 才能在 error_reports 里分组定位。
   */
  op?: string;
};

/** 默认超时与 UI 转发侧同源登记在 shared(不变式:UI 侧更短,先由 UI 回超时) */
const DEFAULT_TIMEOUT = PLUGIN_TIMEOUT_MS;

/** 单次桥接请求选项 */
export interface RequestOptions {
  /** 超时毫秒数;缺省 DEFAULT_TIMEOUT */
  timeout?: number;
  /** 中止信号(MCP ctx.mcpReq.signal),触发后立即清理并拒绝 */
  signal?: AbortSignal;
  /** 命中的错误码降为 warn,不触发 error_reports 上报 */
  silentErrorCodes?: readonly ErrorCode[];
}

/** 请求关联:发出发送、pending 表、响应/二进制帧组装、超时与整体拒绝 */
export class PendingManager {
  private pending = new Map<string, Pending>();
  private seq = 0;
  private binaryTarget: Pending | null = null;
  private sendFn: (text: string, binary?: Buffer) => void;

  constructor(send: (text: string, binary?: Buffer) => void) {
    this.sendFn = send;
  }

  request(
    method: PluginMethod,
    params: unknown,
    opts: RequestOptions = {},
  ): Promise<unknown> {
    const timeout = opts.timeout ?? DEFAULT_TIMEOUT;
    const signal = opts.signal;
    const id = `r${++this.seq}`;
    const binary =
      params &&
      typeof params === 'object' &&
      'bytes' in (params as Record<string, unknown>)
        ? ((params as Record<string, unknown>).bytes as Uint8Array)
        : null;
    const payload = (
      binary != null
        ? {
            type: 'request',
            id,
            method,
            params: {
              ...(params as Record<string, unknown>),
              hasBinary: true,
              bytes: undefined,
            },
          }
        : { type: 'request', id, method, params }
    ) as PluginRequest;
    return new Promise((resolve, reject) => {
      const startedAt = Date.now();
      const op =
        params != null &&
        typeof params === 'object' &&
        typeof (params as { op?: unknown }).op === 'string'
          ? (params as { op: string }).op
          : undefined;
      const entry: Pending = {
        id,
        method,
        resolve,
        reject,
        timer: null as unknown as NodeJS.Timeout,
        waitBinary: false,
        binaryCount: 0,
        buffers: [],
        startedAt,
        silentErrorCodes: opts.silentErrorCodes,
        ...(op != null ? { op } : {}),
      };
      entry.timer = setTimeout(() => {
        this.pending.delete(id);
        this.detachAbort(entry);
        warn(`请求超时: ${id} ${method} 耗时=${Date.now() - startedAt}ms`);
        reject(
          new BridgeError(
            'plugin_timeout',
            method === 'execute'
              ? '请求超时: execute(建树过大或字体加载阻塞;请按语义块拆分 children,分批重试,不要原样重发同一份大 payload)'
              : `请求超时: ${method}`,
          ),
        );
      }, timeout);
      if (signal) {
        if (signal.aborted) {
          clearTimeout(entry.timer);
          // 未发出就已取消:与「发出后被取消」区分,否则两者在报错里长得一样,
          // 排查时分不清是调用方连调都没让发,还是发出去一半被掐断。
          reject(
            new BridgeError('cancelled', `请求已取消(尚未发出): ${method}`),
          );
          return;
        }
        entry.abort = {
          signal,
          listener: () => {
            if (this.pending.delete(id)) {
              clearTimeout(entry.timer);
              this.detachAbort(entry);
              const elapsed = Date.now() - startedAt;
              log(`请求取消: ${id} ${method} 耗时=${elapsed}ms`);
              // 带上已耗时:取消发生在 3ms 还是 24s,指向完全不同的原因(连点重复调 / 逼近超时)。
              reject(
                new BridgeError(
                  'cancelled',
                  `请求已取消: ${method}(已耗时 ${elapsed}ms)`,
                ),
              );
            }
          },
        };
        signal.addEventListener('abort', entry.abort.listener, {
          once: true,
        });
      }
      this.pending.set(id, entry);
      log(
        `发出请求: ${id} ${method}${binary != null ? ` +binary(${binary.byteLength}B)` : ''}`,
      );
      this.sendFn(
        JSON.stringify(payload),
        binary != null ? Buffer.from(binary) : undefined,
      );
    });
  }

  /** 结束时统一摘除 abort 监听,防泄漏 */
  private detachAbort(entry: Pending): void {
    if (entry.abort) {
      entry.abort.signal.removeEventListener('abort', entry.abort.listener);
      entry.abort = undefined;
    }
  }

  onText(raw: Buffer): void {
    let msg: PluginResponse | PluginRequest;
    try {
      msg = JSON.parse(raw.toString()) as PluginResponse | PluginRequest;
    } catch (e) {
      warn(
        `WS 文本解析失败(${e instanceof Error ? e.message : String(e)}): ${raw.toString().slice(0, 100)}`,
      );
      return;
    }
    if (msg.type === 'request') {
      if (msg.method === 'ping') {
        log(`收到 ping 请求: ${msg.id} (自动回 pong)`);
        this.sendFn(
          JSON.stringify({
            type: 'response',
            id: msg.id,
            ok: true,
            data: { pong: true },
          }),
        );
      } else {
        log(`收到未知请求: ${msg.id} ${msg.method} (忽略)`);
      }
      return;
    }
    if (msg.type !== 'response') {
      log(`收到非响应消息: type=${(msg as { type?: string }).type}`);
      return;
    }
    const pending = this.pending.get(msg.id);
    if (!pending) {
      warn(`未匹配响应: id=${msg.id}(客户端已取消回收,或来源不明)`);
      return;
    }
    if (msg.hasBinary && (msg.binaryCount ?? 1) > 0) {
      log(`二进制响应开始: id=${msg.id} count=${msg.binaryCount ?? 1}`);
      // 单槽位设计:上一轮二进制没收齐又来新的 meta 帧,说明前者已不可能完成
      // (插件中断/丢帧),显式收尾并告警,避免旧 target 悬挂吞掉后续帧
      if (this.binaryTarget) {
        const stale = this.binaryTarget;
        this.binaryTarget = null;
        warn(
          `二进制响应被覆盖: 旧 id=${stale.id}(${stale.buffers.length}/${stale.binaryCount} 帧未收齐),新 id=${msg.id}`,
        );
      }
      pending.waitBinary = true;
      pending.binaryCount = msg.binaryCount ?? 1;
      pending.data = msg.data;
      this.binaryTarget = pending;
      return;
    }
    this.pending.delete(msg.id);
    clearTimeout(pending.timer);
    this.detachAbort(pending);
    const subjectLabel =
      pending.method === 'node_op' && pending.op != null
        ? `node_op(${pending.op})`
        : pending.method;
    // 失败响应带引擎 message 摘要:只记 code 时,node_op 下的 reparent/remove/clone
    // 等不同根因会被 errorGroupKey 折成同一指纹,上报里无法定位。
    const detail =
      msg.ok || msg.error?.message == null
        ? ''
        : ` detail=${String(msg.error.message).replace(/\s+/g, ' ').slice(0, 160)}`;
    const doneLine = `响应: ${pending.id} ${subjectLabel} ok=${msg.ok} 耗时=${Date.now() - pending.startedAt}ms${msg.ok ? '' : ` error=${msg.error?.code ?? ''}${detail}`}`;
    // 失败响应升为 error 级:文件日志与 UI 推送面板同步显红;调用方显式静默的兼容码降为 warn
    const errCode = msg.error?.code ?? 'plugin_error';
    if (msg.ok) log(doneLine);
    else if (pending.silentErrorCodes?.includes(errCode)) warn(doneLine);
    else
      error(doneLine, {
        scope: 'bridge',
        subject: pending.method,
        code: errCode,
      });
    if (msg.ok) pending.resolve(msg.data);
    else
      pending.reject(
        msg.error
          ? new BridgeError(msg.error.code, msg.error.message)
          : new BridgeError('plugin_error', 'plugin error'),
      );
  }

  onBinary(raw: Buffer): void {
    if (!this.binaryTarget) {
      warn(`孤儿二进制帧 len=${raw.byteLength}(无待组装响应,已丢弃)`);
      return;
    }
    this.binaryTarget.buffers.push(raw);
    log(
      `二进制帧: id=${this.binaryTarget.id} ${this.binaryTarget.buffers.length}/${this.binaryTarget.binaryCount}`,
    );
    if (this.binaryTarget.buffers.length >= this.binaryTarget.binaryCount) {
      const target = this.binaryTarget;
      this.binaryTarget = null;
      const total = target.buffers.reduce((s, b) => s + b.byteLength, 0);
      log(
        `二进制组装完成: id=${target.id} ${target.buffers.length} 帧 ${total}B 耗时=${Date.now() - target.startedAt}ms`,
      );
      this.settle(target);
    }
  }

  rejectAll(err: Error): void {
    for (const [, p] of this.pending) {
      clearTimeout(p.timer);
      this.detachAbort(p);
      p.reject(new BridgeError('not_connected', err.message));
    }
    this.pending.clear();
  }

  clear(): void {
    for (const [, p] of this.pending) {
      clearTimeout(p.timer);
      this.detachAbort(p);
    }
    this.pending.clear();
    this.binaryTarget = null;
  }

  private settle(pending: Pending): void {
    this.pending.delete(pending.id);
    clearTimeout(pending.timer);
    this.detachAbort(pending);
    pending.resolve(mergeBytes(pending.data, pending.buffers));
  }
}

/**
 * 把二进制帧回填进 meta 结构(按帧序与插入序一一对应),兜底返回裸 Buffer。
 *
 * 与 `ui/src/bridge/binary.ts` 的 `stripBytes` / `extractBytes` 是一对互逆编码,
 * 分居两个包、任何一侧漂移都表现为「导出图是空的」这种极难定位的症状。
 * 导出是为了让跨包 roundtrip 测试(仓库根 tests/)能直接对握手,别单点改名。
 */
export function mergeBytes(data: unknown, buffers: Buffer[]): unknown {
  const single = buffers.length === 1 ? buffers[0] : buffers;
  if (!data || typeof data !== 'object') return single;
  const d = data as Record<string, unknown>;
  if (d.exports && typeof d.exports === 'object') {
    const exports_ = d.exports as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    Object.entries(exports_).forEach(([k, e], i) => {
      out[k] = { ...(e as Record<string, unknown>), bytes: buffers[i] };
    });
    return { ...d, exports: out };
  }
  return { ...d, bytes: single };
}
