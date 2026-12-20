import type { Provider } from './generation'
import { excerpt } from './generation.ts'

export const mock: Provider = async (inputs, signal) => {
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, 900)
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer)
        reject(signal.reason)
      },
      { once: true },
    )
  })
  const port = inputs.map(({ text }) => text.match(/\bEXPOSE\s+(\d{1,5})\b/i)?.[1]).find(Boolean)
  if (port)
    return {
      summary: 'The container declares port ' + port + ' with EXPOSE.',
      explanation:
        'EXPOSE documents port ' +
        port +
        ' inside the container. To reach it from the host, publish a host port mapped to ' +
        port +
        ' when starting the container.',
      practice: 'How would you map host port 8080 to container port ' + port + '?',
    }
  const lines = inputs.slice(0, 2).map(({ text }) => excerpt(text.trim().split(/\r?\n/, 1)[0], 100))
  const topic = '“' + lines[0] + '”'
  return {
    summary: 'Focus on ' + topic + (lines.length > 1 ? ' alongside “' + lines[1] + '”' : '') + '.',
    explanation:
      inputs[0].kind === 'code'
        ? 'Start with ' +
          topic +
          '. Trace what this line sets up and which later step depends on it.'
        : 'Use ' +
          topic +
          ' as a starting point. Separate what you observed from what you expected, then identify one change that could explain the difference.',
    practice: 'How would you demonstrate ' + topic + ' in a small example?',
  }
}
