import type { Context, Session } from 'koishi'
import { Schema, Service } from 'koishi'

export const name = 'qq-user-info'

declare module 'koishi' {
  interface Context {
    'qq-user-info'?: QQUserInfoService
  }
}

class QQUserInfoService extends Service<QQUserInfoService.Config> {
  constructor(ctx: Context, config: QQUserInfoService.Config) {
    super(ctx, 'qq-user-info')
    this.config = config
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

  async processSession(session: Session) {
    const appid = session.bot.config.id
    const openid = session.userId
    if (appid && openid && /^[0-9A-F]{32}$/.test(openid)) {
      const user = (session.event.user ??= { id: openid })
      user.avatar ??= this.makeUserAvatar(appid, openid)
      const userInfo = await this.getUserInfo(appid, openid)
      userInfo && (user.name = userInfo.nickname)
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
