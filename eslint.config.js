import antfu from '@antfu/eslint-config'

export default antfu({
  rules: {
    'antfu/if-newline': 'off',
    'style/brace-style': 'off',
    'ts/no-redeclare': 'off',
    'ts/no-namespace': 'off',
  },
})
