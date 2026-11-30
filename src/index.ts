import type Cache from '@koishijs/cache'
import type { Context, Session } from 'koishi'
import { Schema, Service } from 'koishi'

export const name = 'qq-user-info'

declare module '@koishijs/cache' {
  interface Tables {
    'qq-user-info/card': string
  }
}

declare module 'koishi' {
  interface Context {
    'qq-user-info'?: QQInfoService
  }
}

export interface QQInfo {
  openid: string
  nickname: string
  button: number
  age: number
  head_decorate: number
}

interface QQAuthor {
  username?: string
  member_nickname?: string
}

class QQInfoService extends Service<QQInfoService.Config> {
  static inject = { optional: ['cache'] }

  /** 同一用户并发查询时复用同一个请求（in-flight） */
  private inflight = new Map<string, Promise<QQInfo | undefined>>()

  constructor(ctx: Context, public config: QQInfoService.Config) {
    super(ctx, 'qq-user-info')
    ctx.platform('qq').on('internal/session', session => this.processSession(session))
    ctx.platform('qq').on('attach-user', session => this.processSession(session))
  }

  makeUserAvatar(appId: string, openId: string) {
    return `https://q.qlogo.cn/qqapp/${appId}/${openId}/640`
  }

  async getInfo(appId: string, openId: string): Promise<QQInfo | undefined> {
    const url = `${this.config.endpoint}?appid=${appId}&openid=${openId}`
    try {
      const response = await this.ctx.http.get(url)
      if (response.code === 1)
        return response.data as QQInfo
      this.ctx.logger.warn(`failed to get user info: %o`, response)
    } catch (error) {
      this.ctx.logger.warn(`failed to get user info: %o`, error)
    }
  }

  private fetchInfo(appId: string, openId: string) {
    const key = `${appId}:${openId}`
    let promise = this.inflight.get(key)
    if (!promise) {
      promise = this.getInfo(appId, openId).finally(() => this.inflight.delete(key))
      this.inflight.set(key, promise)
    }
    return promise
  }

  async processSession({ bot, userId, event }: Session) {
    const { appId = bot.config.id } = bot.config
    if (!appId || !userId || !/^[0-9A-F]{32}$/.test(userId)) return

    const user = event.user ??= { id: userId }
    user.avatar ??= this.makeUserAvatar(appId, userId)

    const cache = this.ctx.cache as Cache | undefined
    const author = event._data?.d?.author as QQAuthor | undefined
    const card = author?.member_nickname
    if (card && cache) await cache.set('qq-user-info/card', userId, card, this.config.cardTtl)
    const info = await this.fetchInfo(appId, userId)
    info && Object.assign(user, info)
    const nickname = card ?? await cache?.get('qq-user-info/card', userId)
    const username = author?.username ?? info?.nickname ?? user.name
    username && (user.name = user.username = username)
    if (nickname) {
      const member = event.member ??= {}
      member.nick = member.name = nickname
    }
  }
}

namespace QQInfoService {
  export interface Config {
    endpoint: string
    cardTtl: number
  }

  export const Config: Schema<Config> = Schema.object({
    endpoint: Schema.string()
      .role('link')
      .default('https://oiapi.net/api/Openid')
      .description('API 接口地址'),
    cardTtl: Schema.natural()
      .role('ms')
      .default(30 * 24 * 60 * 60 * 1000)
      .description('群名片缓存时间，0 表示不过期。'),
  })
}

export default QQInfoService
