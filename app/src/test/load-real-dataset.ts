// Test helper: loads a fixed regression dataset (the original 9-index Nifty
// sample, kept in fixtures/nifty-sample.csv) through the real parseCSVData()
// code path. The golden-value engine tests were computed against this sample,
// so it stays frozen even though the live page now ships different data.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { parseCSVData } from '../data/parse'

const __dirname = dirname(fileURLToPath(import.meta.url))

export function loadRealDatasetIntoStore(): void {
  parseCSVData(readFileSync(join(__dirname, 'fixtures/nifty-sample.csv'), 'utf8').trim())
}
