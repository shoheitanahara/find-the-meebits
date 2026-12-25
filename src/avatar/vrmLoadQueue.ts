import { getMaxConcurrentVrmLoads } from '../game/perfConfig'

type PendingLoad = {
  priority: number
  run: () => void
  isWanted?: () => boolean
  reject: (reason: unknown) => void
}

let activeLoads = 0
const pendingLoads: PendingLoad[] = []

/**
 * 優先度順に読み込む。isWanted を渡すと、順番が来たときに不要になっていれば読み込まずに捨てる
 * （アンマウント済みの NPC、前のステージの先読みなど）。
 */
export function enqueueVrmLoad<T>(
  loader: () => Promise<T>,
  priority = 9999,
  isWanted?: () => boolean,
): Promise<T> {
  return new Promise((resolve, reject) => {
    pendingLoads.push({
      priority,
      isWanted,
      reject,
      run: () => {
        activeLoads += 1

        loader()
          .then(resolve, reject)
          .finally(() => {
            activeLoads -= 1
            drainQueue()
          })
      },
    })

    pendingLoads.sort((left, right) => left.priority - right.priority)
    drainQueue()
  })
}

function drainQueue() {
  while (activeLoads < getMaxConcurrentVrmLoads() && pendingLoads.length > 0) {
    const nextLoad = pendingLoads.shift()!
    if (nextLoad.isWanted && !nextLoad.isWanted()) {
      nextLoad.reject(new Error('VRM load is no longer needed.'))
      continue
    }
    nextLoad.run()
  }
}

/** タブ復帰などで止まっているキューを再駆動する */
export function kickVrmLoadQueue() {
  drainQueue()
}
