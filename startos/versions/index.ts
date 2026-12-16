import { VersionGraph } from '@start9labs/start-sdk'
import { current } from './current'
import { v_12_1_0_1 } from './v12.1.0_1'
import { v_12_1_1_3 } from './v12.1.1_3'

export const versionGraph = VersionGraph.of({
  current,
  other: [v_12_1_1_3, v_12_1_0_1],
})
