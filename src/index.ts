import type { Context } from 'koishi'
import { Schema } from 'koishi'

export const name = 'qq-user-info'

declare module '@satorijs/protocol' {
  interface User {
    age?: number
  }
}

export interface Config {
  endpoint: string
}

export const Config: Schema<Config> = Schema.object({
  endpoint: Schema.string()
    .role('link')
    .default('https://oiapi.net/api/Openid')
    .description('API 接口地址'),
  events: Schema.array(Schema.string()).default(['user']),
})

export function apply(ctx: Context, config: Config) {
  ctx.platform('qq').on('internal/session', async (session) => {
    if (session.bot.config.id && session.username === session.userId
      && session.userId && /^[0-9A-F]{32}$/.test(session.userId)) {
      const appid = session.bot.config.id
      const user = (session.event.user ??= { id: session.userId })
      user.avatar ||= `https://q.qlogo.cn/qqapp/${appid}/${session.userId}/640`
      const url = `${config.endpoint}?appid=${appid}&openid=${session.userId}`
      const response = await ctx.http.get(url)
      if (response.code === 1) {
        user.name = response.data.nickname
        user.age = response.data.age
      }
    }
  }, true)
}
