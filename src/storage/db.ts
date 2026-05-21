import Dexie, { Table } from 'dexie';
import { UsageRecord } from './types';

export class TokenDatabase extends Dexie {
  records!: Table<UsageRecord, number>;

  constructor() {
    super('TokenTracker');
    this.version(1).stores({
      records: '++id, timestamp, source, model, provider',
    });
  }

  async addRecord(record: Omit<UsageRecord, 'id'>): Promise<number> {
    return await this.records.add(record as UsageRecord);
  }

  async getRecordsSince(since: number): Promise<UsageRecord[]> {
    return await this.records
      .where('timestamp')
      .aboveOrEqual(since)
      .reverse()
      .sortBy('timestamp');
  }

  async getRecordsInRange(start: number, end: number): Promise<UsageRecord[]> {
    return await this.records
      .where('timestamp')
      .between(start, end)
      .reverse()
      .sortBy('timestamp');
  }

  async getTodayRecords(): Promise<UsageRecord[]> {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    return this.getRecordsSince(startOfDay.getTime());
  }

  async getLast7DaysRecords(): Promise<UsageRecord[]> {
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    return this.getRecordsSince(sevenDaysAgo);
  }

  async getLatestRecord(): Promise<UsageRecord | undefined> {
    return await this.records.orderBy('timestamp').last();
  }

  async getDailyAggregates(days: number): Promise<Map<string, { input: number; output: number; cost: number; count: number }>> {
    const since = Date.now() - days * 24 * 60 * 60 * 1000;
    const records = await this.getRecordsSince(since);
    const map = new Map<string, { input: number; output: number; cost: number; count: number }>();

    for (const r of records) {
      const dateKey = new Date(r.timestamp).toISOString().slice(0, 10);
      const existing = map.get(dateKey) || { input: 0, output: 0, cost: 0, count: 0 };
      existing.input += r.inputTokens;
      existing.output += r.outputTokens;
      existing.cost += r.estimatedCostUsd;
      existing.count += 1;
      map.set(dateKey, existing);
    }

    return map;
  }

  async getTopContextNotes(days: number, limit: number = 10): Promise<{ path: string; count: number }[]> {
    const since = Date.now() - days * 24 * 60 * 60 * 1000;
    const records = await this.getRecordsSince(since);
    const noteCount = new Map<string, number>();

    for (const r of records) {
      for (const note of r.contextNotes) {
        noteCount.set(note, (noteCount.get(note) || 0) + 1);
      }
    }

    return Array.from(noteCount.entries())
      .map(([path, count]) => ({ path, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);
  }

  async cleanup(retentionDays: number): Promise<number> {
    const cutoff = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
    return await this.records.where('timestamp').below(cutoff).delete();
  }

  async getTotalCount(): Promise<number> {
    return await this.records.count();
  }

  async exportAll(): Promise<UsageRecord[]> {
    return await this.records.orderBy('timestamp').toArray();
  }

  async clearAll(): Promise<void> {
    await this.records.clear();
  }
}
