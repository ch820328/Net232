import { makeAutoObservable } from 'mobx';

/**
 * MarketStore – simple global state for stock prices and FX rates.
 * Updated during every sync pull.
 */
export interface HistoryPoint {
    date: string;
    value: number;
}

class MarketStore {
    smciPriceUsd: number = 36.5;
    usdTwdRate: number = 31.8;
    smciHistory: HistoryPoint[] = [];
    usdTwdHistory: HistoryPoint[] = [];
    lastUpdated: Date | null = null;

    constructor() {
        makeAutoObservable(this);
    }

    update(smci: number, fx: number, smciHistory?: HistoryPoint[], usdTwdHistory?: HistoryPoint[]) {
        this.smciPriceUsd = smci;
        this.usdTwdRate = fx;
        if (smciHistory) this.smciHistory = smciHistory;
        if (usdTwdHistory) this.usdTwdHistory = usdTwdHistory;
        this.lastUpdated = new Date();
        console.log(`[MarketStore] Updated: SMCI=$${smci}, FX=${fx} (History: ${smciHistory?.length ?? 0} points)`);
    }
}

export const marketStore = new MarketStore();
