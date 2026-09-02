import type { Context, Session } from 'koishi'
import { Schema, Service } from 'koishi'

export const name = 'qq-user-info'

declare module 'koishi' {
  interface Context {
    'qq-user-info'?: QQUserInfoService
  }
}

class QQUserInfoService extends Service<QQUserInfoService.Config> {
  constructor(ctx: Context, public config: QQUserInfoService.Config) {
    super(ctx, 'qq-user-info')
    ctx.platform('qq').on('internal/session', session => this.processSession(session))
    ctx.platform('qq').on('attach-user', session => this.processSession(session))
  }

  makeUserAvatar(appid: string, openid: string) {
    return `https://q.qlogo.cn/qqapp/${appid}/${openid}/640`
  }

  async getUserInfo(appid: string, openid: string) {
    const url = `${this.config.endpoint}?appid=${appid}&openid=${openid}`
    const response = await this.ctx.http.get(url)
    if (response.code !== 1)
      return this.ctx.logger.warn(`failed to get user info: %o`, response)
    return response.data as {
      openid: string
      nickname: string
      button: number
      age: number
      head_decorate: number
    }
  }

  async processSession({ bot, userId, event }: Session) {
    const { appId = bot.config.id } = bot.config
    if (appId && userId && /^[0-9A-F]{32}$/.test(userId)) {
      const user = (event.user ??= { id: userId })
      user.avatar ??= this.makeUserAvatar(appId, userId)
      const userInfo = await this.getUserInfo(appId, userId)
      userInfo && Object.assign(user, userInfo)
    }
  }
}

namespace QQUserInfoService {
  export interface Config {
    endpoint: string
  }

  export const Config: Schema<Config> = Schema.object({
    endpoint: Schema.string()
      .role('link')
      .default('https://oiapi.net/api/Openid')
      .description('API 接口地址'),
  })
}

export default QQUserInfoService
