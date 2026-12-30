import type { Group, Incident, Resolution, Severity, Source, Verification } from './types';
import { byId } from './exchanges';
import { ARCHIVE_DATE } from './config';

export const severityOf = (usd: number | null): Severity => usd == null ? 'Unknown' : usd >= 1e8 ? 'Critical' : usd >= 2e7 ? 'High' : usd >= 1e6 ? 'Moderate' : 'Low';
const host = (u: string) => new URL(u).hostname.replace(/^www\./, '');
const src = (u: string): Source => ({ label: host(u), url: u });
const LL = 'https://defillama.com/hacks';
const RECOVERY = 'https://www.cultofmoney.com/crypto-hacks/';

/* exchange | date | loss USD millions | customers Y/P/N/?/- (- = not affected or not applicable) | source | recovered USD millions
   Loss = original reported value at the time. Compiled 30 Dec 2026 from the linked reports. */
const ROWS = `
bitget|2026-09-24|387|Y|https://www.bitget.com/support/articles/12560603896024
grinex|2026-04-16|13.7|N|https://cointelegraph.com/news/grinex-hack-14m-crypto-exchange-suspends-trading
bitpanda|2026-12-12|37|?|${LL}
paribu|2026-12-22|13.6|?|${LL}
upbit|2025-11-26|36|Y|https://decrypt.co/350303/upbit-hack-north-koreas-lazarus-seoul-opens-probe
swissborg|2025-09-09|41.5|Y|https://rekt.news/swissborg-rekt
btcturk|2025-08-14|48|Y|https://cointelegraph.com/news/btcturk-withdrawal-halt-hack-report
woox|2025-07-24|14|Y|https://woox.io/blog/july-24th-security-incident-post-mortem
coindcx|2025-07-19|44.2|-|https://decrypt.co/332903/coindcx-employee-arrested-over-44m-exchange-hack
bigone|2025-07-16|27|Y|https://rekt.news/bigone-rekt
nobitex|2025-06-18|82|?|https://www.reuters.com/world/middle-east/iran-crypto-exchange-hit-by-hackers-90-million-destroyed-2025-06-18/
bitopro|2025-05-08|11.5|Y|https://www.theblock.co/news/regulation/2025-06-02-zachxbt-flags-suspicious-11-5m-outflows-from-bitopro-exchanges-hot-wallets-says-it-was-likely-exploited-356522
phemex|2025-01-23|73|?|https://rekt.news/phemex-rekt/
m2|2024-10-31|13.7|Y|https://cointelegraph.com/news/m2-crypto-exchange-hacked-13-m-funds-restored
bingx|2024-09-20|43.3|Y|https://rekt.news/bingx-rekt/
indodax|2024-09-10|25.2|Y|https://rekt.news/indodax-rekt
btcturk|2024-06-22|54|Y|https://cryptoslate.com/btcturk-hack-sees-48-million-in-crypto-vanish-from-hot-wallets/
lykke|2024-06-04|22.4|?|https://www.web3isgoinggreat.com/single/lykke-hack
rain|2024-04-29|14.8|Y|https://www.web3isgoinggreat.com/single/rain-hack
htx|2023-11-22|13.6|Y|https://cointelegraph.com/news/htx-exchange-loses-14-million-hot-wallet-hack
poloniex|2023-11-10|126|Y|https://rekt.news/poloniex-rekt
htx|2023-09-25|8|Y|https://www.theblock.co/news/ecosystems/2023-09-25-justin-sun-says-htx-hacked-for-5000-eth-but-will-cover-losses-252799|8
coinex|2023-09-12|55|Y|https://rekt.news/coinex-rekt/
bitrue|2023-04-14|23|Y|https://www.coindesk.com/business/2023/04/14/crypto-exchange-bitrue-drained-of-23m-in-hack-of-ether-shiba-inu-other-tokens/
gdac|2023-04-08|13.9|?|https://www.web3isgoinggreat.com/single/gdac-exchange-hacked-for-assets-notionally-worth-more-than-14-million
ftx|2022-11-12|450|P|https://www.reuters.com/technology/ftx-says-it-is-investigating-unauthorized-transactions-2022-11-12/
deribit|2022-11-01|28|Y|https://rekt.news/deribit-rekt
bitbns|2022-02-01|7.5|P|${LL}
cryptocom|2022-01-18|33.7|Y|https://rekt.news/cryptocom-rekt
ascendex|2021-12-11|77|Y|https://rekt.news/ascendex-rekt/
bitmart|2021-12-04|196|P|https://rekt.news/bitmart-rekt
bilaxy|2021-08-29|21.7|?|https://hacked.slowmist.io/?c=Exchange&page=5
liquid|2021-08-19|91.3|Y|https://www.cnbc.com/2021/08/19/liquid-cryptocurrency-exchange-hack.html
exmo|2020-12-21|10.5|Y|https://cointelegraph.com/news/exmo-crypto-exchange-suffers-hack-halts-all-withdrawals
kucoin|2020-09-29|281|Y|https://www.bbc.com/news/technology-58331959|235
eterbase|2020-09-08|5.4|N|https://www.theblock.co/news/markets/2020-09-08-european-crypto-exchange-eterbase-hacked-lost-5-million-77141
okx|2020-08-18|5.6|-|https://cointelegraph.com/news/51-attack-bleeds-more-than-5m-from-ethereum-classic
upbit|2019-11-27|49.3|Y|https://www.zdnet.com/article/upbit-cryptocurrency-exchange-loses-48-5-million-to-hackers/
cointiger|2019-08-17|9.2|N|${LL}
bitpoint|2019-07-12|27.6|Y|https://hacked.slowmist.io/?c=Exchange&page=7
kraken|2019-06-02|10.4|?|${LL}
binance|2019-05-07|40|Y|https://www.cnbc.com/2019/05/08/binance-bitcoin-hack-over-40-million-of-cryptocurrency-stolen.html
bithumb|2019-03-29|19|-|https://hacked.slowmist.io/?c=Exchange&page=8
coinbene|2019-03-25|40|N|https://cointelegraph.com/news/over-100-million-missing-coinbene-claims-maintenance-a-month-of-questions-point-toward-a-hack
dragonex|2019-03-24|7|P|https://cointelegraph.com/news/singapore-crypto-exchange-dragonex-reports-hack-of-both-platform-user-assets
coinbin|2019-02-20|26|N|https://hacked.slowmist.io/?c=Exchange&page=8
cryptopia|2019-01-14|16|P|https://www.rnz.co.nz/news/national/537243/users-of-hacked-crypto-firm-get-millions-back
zaif|2018-09-14|60|Y|https://www.crowdfundinsider.com/2018/10/140030-hacked-japanese-crypto-exchange-zaif-acquired-says-it-will-compensate-users-though-no-date-set/
bithumb|2018-06-21|31|Y|https://www.koreatimes.co.kr/www/tech/2018/06/133_250963.html
coinrail|2018-06-10|37.2|P|https://web.archive.org/web/20180613125440/https://coinrail.co.kr/
gate|2018-04-21|235|Y|https://www.investing.com/news/cryptocurrency-news/zachxbt-slams-gateio-for-not-disclosing-2018-hack-behind-230m-loss-2945842
bitgrail|2018-02-12|170|P|https://en.wikipedia.org/wiki/Nano_(cryptocurrency)
coincheck|2018-01-26|534|Y|https://www.bloomberg.com/news/articles/2018-01-27/coincheck-to-repay-customers-who-lost-money-in-400-million-hack
bitfinex|2016-08-02|72|Y|https://www.reuters.com/article/us-bitfinex-hacked-hongkong/bitfinex-exchange-customers-to-get-36-percent-haircut-debt-token-idUSKCN10I06H
bitstamp|2015-01-05|5.2|Y|https://fortune.com/2015/01/05/bitstamp-bitcoin-freeze-hack/
cryptsy|2014-07-29|9.58|P|https://www.theblock.co/news/regulation/2020-01-13-coinbase-offers-nearly-1-million-settlement-to-cryptsy-victims-following-class-action-lawsuit-52837
mtgox|2014-02-07|470|P|https://www.bloomberg.com/news/articles/2021-11-16/mt-gox-bitcoin-repayment-plan-gains-final-approval-from-trustee
mtgox|2011-06-19|8.75|Y|https://www.theregister.co.uk/2011/06/19/bitcoin_values_collapse_again/`;

const CUST = { Y: 'Covered', P: 'Partly covered', N: 'Not covered', '?': 'Pending', '-': 'Not affected' } as const;
export const fmtM = (n: number) => n >= 1e9 ? `$${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(n >= 1e8 ? 0 : 1)}M` : `$${Math.round(n).toLocaleString('en-US')}`;

const base: Incident[] = ROWS.trim().split('\n').map((l) => {
  const [ex, date, m, c, url, rec] = l.split('|');
  const t = Date.parse(date + 'T00:00:00Z'), usd = +m * 1e6, e = byId.get(ex)!;
  const customers = CUST[c as keyof typeof CUST];
  const recent = ARCHIVE_DATE - t < 120 * 864e5;
  const status: Resolution = c === 'Y' ? 'Resolved' : c === 'P' ? 'Recovering' : recent && c === '?' ? 'Newly reported' : 'Unknown';
  return {
    id: `${ex}-${date.replaceAll('-', '')}`, exchangeId: ex, exchange: e.name, title: `${e.name} loses ${fmtM(usd)} in reported theft`,
    group: 'security', category: 'Exchange hack', occurred: t, ingested: ARCHIVE_DATE, verification: 'Credibly reported',
    severity: severityOf(usd), status, lossUsd: usd, otherEstimates: [], recoveredUsd: rec ? +rec * 1e6 : null, customers, withdrawalsHalted: false, chains: [],
    summary: `${e.name} was reported to have lost about ${fmtM(usd)}. Customer position on record: ${customers.toLowerCase()}.`,
    sources: [src(url), { label: 'Recovery status', url: RECOVERY }], timeline: [{ t, text: 'Incident date on record', source: src(url) }], origin: 'archive',
  };
});

type Ev = [t: string, text: string, url: string];
function full(o: { ex: string; date: string; suffix?: string; title: string; group?: Group; category: string; v?: Verification; sev?: Severity; status: Resolution; loss?: number | null; lossNote?: string; est?: [number, string][]; rec?: number; customers?: Incident['customers']; halted?: boolean; chains?: string[]; summary: string; ev: Ev[] }): Incident {
  const t = Date.parse(o.date + 'T00:00:00Z'), loss = o.loss ?? null;
  const urls = [...new Set(o.ev.map((e) => e[2]))];
  return {
    id: `${o.ex}-${o.date.replaceAll('-', '')}${o.suffix ?? ''}`, exchangeId: o.ex, exchange: byId.get(o.ex)!.name, title: o.title, group: o.group ?? 'security', category: o.category,
    occurred: t, ingested: ARCHIVE_DATE, verification: o.v ?? 'Officially confirmed', severity: o.sev ?? severityOf(loss), status: o.status, lossUsd: loss, lossNote: o.lossNote,
    otherEstimates: (o.est ?? []).map(([usd, u]) => ({ usd, source: src(u) })), recoveredUsd: o.rec ?? null, customers: o.customers ?? 'Unknown', withdrawalsHalted: !!o.halted,
    chains: o.chains ?? [], summary: o.summary, sources: urls.map(src), timeline: o.ev.map(([d, text, u]) => ({ t: Date.parse(d + 'T00:00:00Z'), text, source: src(u) })), origin: 'archive',
  };
}
const detailed: Incident[] = [
  full({ ex: 'brasilbitcoin', date: '2026-12-29', title: 'Brasil Bitcoin confirms wallet incident and suspends its platform', category: 'Hot wallet compromise', status: 'Ongoing', loss: 6.7e6, lossNote: 'Estimate by Scam Sniffer. The exchange has not published a figure.', est: [[4e6, 'https://forklog.com/en/experts-suspect-4-million-hack-of-brasil-bitcoin-exchange/']], customers: 'Pending', halted: true, chains: ['Bitcoin', 'Ethereum', 'Solana', 'XRP Ledger'],
    summary: 'The Brazilian exchange confirmed a security incident in its crypto wallets and suspended platform access. Scam Sniffer estimates about $6.7M left its wallets across 15 blockchains.',
    ev: [['2026-12-29', 'Scam Sniffer flags more than $4M leaving hot wallets', 'https://forklog.com/en/experts-suspect-4-million-hack-of-brasil-bitcoin-exchange/'], ['2026-12-29', 'Exchange confirms the incident and suspends access; estimate rises to $6.7M', 'https://www.cryptopolitan.com/brasil-bitcoin-hack-hits-6-7m-deposits/']] }),
  full({ ex: 'cexio', date: '2026-12-29', suffix: '-wd', title: 'CEX.IO suspends withdrawals after unusual activity on one system', group: 'operational', category: 'Withdrawal suspension', sev: 'Unknown', status: 'Ongoing', halted: true, customers: 'Unknown',
    summary: 'CEX.IO halted processing of fiat and crypto transactions as a precaution and says customer funds and data are safe. It has not said whether anyone gained unauthorised access, so this is recorded as an operational event, not a hack.',
    ev: [['2026-12-29', 'Withdrawals suspended; exchange reports unusual activity on one system', 'https://crypto.news/cex-io-withdrawals-suspended-unusual-activity/']] }),
  full({ ex: 'ripio', date: '2026-12-27', title: 'Ripio pauses services after intruder reaches a developer computer', category: 'Unauthorised access', sev: 'Unknown', status: 'Ongoing', halted: true, customers: 'Not affected',
    summary: 'The Argentine platform says it detected unauthorised access to a developer’s computer and paused services as a precaution. It reports no loss of customer or company funds. Trading has resumed; withdrawals were still pending on 29 December.',
    ev: [['2026-12-27', 'Unauthorised access detected, according to the founder', 'https://eleconomista.com.ar/cryptos/alerta-cripto-ripio-lleva-mas-38-horas-retiros-suspendidos-tras-incidente-seguridad-n100934'], ['2026-12-29', 'Trading resumes; withdrawals expected back by the end of the day', 'https://www.tokenpost.com/news/technology/83574']] }),
  full({ ex: 'coinbase', date: '2026-12-25', title: 'Coinbase loses about $87.5M through a deposit verification flaw', category: 'Platform exploit', status: 'Contained', loss: 8.75e7, lossNote: 'Estimate published by Coinbase in its post-mortem.', est: [[8.6e7, 'https://www.coindesk.com/markets/2026/12/28/coinbase-s-estimated-usd86-million-christmas-theft-topped-its-quarterly-operating-earnings']], customers: 'Not affected', chains: ['Solana', 'Ethereum', 'Base', 'Arbitrum', 'Optimism'],
    summary: 'A flaw in how Coinbase verified Solana deposits let an attacker withdraw real assets against deposits that never arrived. Coinbase puts the loss at about $87.5M of its own funds, says the flaw is fixed, and says customer funds were not affected.',
    ev: [['2026-12-25', 'Coinbase confirms the bug, calls the amount small and says it is fixed', 'https://theindustryspread.com/coinbase-deposit-processing-bug-corporate-cash/'], ['2026-12-28', 'Outside trackers estimate $86M', 'https://www.coindesk.com/markets/2026/12/28/coinbase-s-estimated-usd86-million-christmas-theft-topped-its-quarterly-operating-earnings'], ['2026-12-29', 'Post-mortem puts the loss at about $87.5M', 'https://cointelegraph.com/news/coinbase-confirms-875m-loss-from-christmas-day-exploit']] }),
  full({ ex: 'mercadobitcoin', date: '2026-11-02', title: 'Mercado Bitcoin exploit, loss estimates differ', category: 'Exchange hack', v: 'Credibly reported', status: 'Unknown', loss: 4e7, lossNote: 'Published estimates conflict.', est: [[4.9e7, 'https://www.cryptopolitan.com/hack-brasil-bitcoin-after-mercado-bitcoin/']], customers: 'Pending',
    summary: 'DefiLlama records a $40M loss at the Brazilian exchange. Cryptopolitan puts it at $49M. Both figures are kept here and only the first counts in totals.',
    ev: [['2026-11-02', 'Recorded by DefiLlama at $40M', LL], ['2026-12-29', 'Cited at $49M in later reporting', 'https://www.cryptopolitan.com/hack-brasil-bitcoin-after-mercado-bitcoin/']] }),
  full({ ex: 'binance', date: '2026-10-29', title: 'Binance hot wallets drained of about $6.3B', category: 'Hot wallet compromise', status: 'Recovering', loss: 6.34e9, lossNote: 'Binance says it deployed more than $6.34B of its own funds to cover the theft.', est: [[6.36e9, RECOVERY]], customers: 'Covered', chains: ['Ethereum', 'Bitcoin', 'Tron', 'Solana'],
    summary: 'The largest exchange theft on record. Binance paused withdrawals, restored them in phases through 26 November, and says customer assets are fully covered from company funds. That is replacement money, not funds recovered from the attacker.',
    ev: [['2026-10-29', 'Hot wallets drained; withdrawals paused', 'https://www.tokenpost.com/news/technology/47136'], ['2026-10-31', 'Phased withdrawals resume with about 90% of assets backed', 'https://www.cnbc.com/2026/10/31/binance-hack-asset-coverage-withdrawals.html'], ['2026-11-26', 'Withdrawal recovery work declared complete, a few networks still paused', 'https://trendandticker.com/news/technology/2026-11-28/binance-lifts-withdrawal-suspension-shifts-safu-to-usdc'], ['2026-12-02', 'Co-CEO apologises; safety fund remains below its $1B target', 'https://www.coindesk.com/business/2026/12/02/binance-ceo-teng-apologizes-for-usd6-3-billion-north-korea-hack-leaves-safety-fund-timeline-open'], ['2026-12-14', 'Compensation reported complete, new proof of reserves for 198 tokens', 'https://en.bloomingbit.io/feed/news/126542']] }),
  full({ ex: 'coindcx', date: '2026-10-21', title: 'CoinDCX $16M loss, accounts disputed by investigators', category: 'Exchange hack', v: 'Disputed', status: 'Unknown', loss: 1.6e7, customers: 'Covered',
    summary: 'Blockchain investigators and the exchange give conflicting accounts of a reported $16M loss. See the source for both positions.',
    ev: [['2026-10-21', 'Loss reported; investigators dispute the exchange account', 'https://protos.com/crypto-exchange-coindcx-lying-about-16m-hack-say-blockchain-investigators/']] }),
  full({ ex: 'bybit', date: '2025-02-21', title: 'Bybit cold wallet transfer hijacked, about $1.5B in ETH taken', category: 'Supply-chain compromise', status: 'Resolved', loss: 1.5e9, est: [[1.46e9, 'https://castlelabs.io/research/crypto-hacks']], rec: 4.29e7, customers: 'Covered', chains: ['Ethereum'],
    summary: 'About 401,000 ETH was taken after a developer at the wallet provider was compromised. Bybit kept withdrawals open and replaced the ether within about 72 hours. The FBI attributed the theft to North Korean actors.',
    ev: [['2025-02-21', 'ETH drained during a routine cold wallet transfer', 'https://www.spark.money/tools/crypto-exchange-security-comparison'], ['2025-02-26', 'FBI public service announcement attributes the theft', 'https://www.ic3.gov/PSA/2025/PSA250226']] }),
  full({ ex: 'wazirx', date: '2024-07-18', title: 'WazirX multisig wallet drained of about $235M', category: 'Hot wallet compromise', status: 'Resolved', loss: 2.35e8, est: [[2.3e8, 'https://en.wikipedia.org/wiki/2024_WazirX_hack']], customers: 'Partly covered', chains: ['Ethereum'],
    summary: 'Withdrawals and trading were suspended after attackers took control of a multisig wallet. A court-approved restructuring took effect and the exchange restarted on 24 October 2025, returning 85% of funds to users.',
    ev: [['2024-07-18', 'Wallet drained; withdrawals and trading suspended', 'https://en.wikipedia.org/wiki/2024_WazirX_hack'], ['2025-10-13', 'Restructuring cleared by the court', 'https://www.coindesk.com/markets/2025/10/13/wazirx-restructuring-cleared-in-massive-relief-for-usd230m-hack-victims'], ['2025-10-24', 'Operations restart', 'https://en.wikipedia.org/wiki/2024_WazirX_hack']] }),
  full({ ex: 'dmm', date: '2024-05-31', title: 'DMM Bitcoin loses 4,502.9 BTC', category: 'Supply-chain compromise', status: 'Resolved', loss: 3.05e8, est: [[3.08e8, 'https://economy.ac/news/2026/11/202611300439']], customers: 'Covered', chains: ['Bitcoin'],
    summary: 'A North Korea-linked group compromised an employee at wallet provider Ginco and altered a legitimate transaction request. Customers were covered and the exchange later closed.',
    ev: [['2024-05-31', '4,502.9 BTC taken', 'https://cryptonews.net/news/security/33683417/'], ['2024-12-24', 'Attribution to a North Korean group published', 'https://economy.ac/news/2026/11/202611300439']] }),
  full({ ex: 'kucoin', date: '2026-12-01', suffix: '-reg', title: 'Austrian regulator bars KuCoin EU Exchange from conducting business', group: 'regulatory', category: 'Exchange restriction', sev: 'Unknown', status: 'Ongoing', summary: 'Austria’s FMA prohibited KuCoin EU Exchange from conducting business with immediate effect in December 2026, citing organisational deficiencies. The exact day is not recorded in our source; the marker uses the first of the month.',
    ev: [['2026-12-01', 'FMA prohibition reported (December 2026)', 'https://en.wikipedia.org/wiki/KuCoin']] }),
  full({ ex: 'coinbase', date: '2025-05-15', suffix: '-data', title: 'Coinbase discloses customer data theft by bribed support agents', category: 'Data breach', sev: 'High', status: 'Contained', customers: 'Covered', summary: 'Coinbase disclosed that overseas support agents were bribed to copy customer data, refused a ransom demand, and said it would reimburse customers tricked into sending funds.',
    ev: [['2025-05-15', 'Disclosure published', 'https://www.coinbase.com/blog/protecting-our-customers-standing-up-to-extortionists']] }),
  full({ ex: 'ftx', date: '2022-11-11', suffix: '-ch11', title: 'FTX files for bankruptcy protection', group: 'operational', category: 'Bankruptcy proceedings', sev: 'Critical', status: 'Recovering', customers: 'Partly covered', summary: 'FTX and affiliated companies filed for Chapter 11 protection in the United States after halting customer withdrawals.',
    ev: [['2022-11-11', 'Chapter 11 filing', 'https://en.wikipedia.org/wiki/Bankruptcy_of_FTX']] }),
  full({ ex: 'binance', date: '2023-11-21', suffix: '-reg', title: 'Binance pleads guilty in $4B US resolution', group: 'regulatory', category: 'Enforcement action', sev: 'Unknown', status: 'Resolved', summary: 'Binance and its then chief executive pleaded guilty to US federal charges in a resolution of more than $4 billion.',
    ev: [['2023-11-21', 'Department of Justice announcement', 'https://www.justice.gov/opa/pr/binance-and-ceo-plead-guilty-federal-charges-4b-resolution']] }),
  full({ ex: 'coinbase', date: '2023-06-06', suffix: '-reg', title: 'SEC sues Coinbase', group: 'regulatory', category: 'Lawsuit', sev: 'Unknown', status: 'Resolved', summary: 'The SEC charged Coinbase with operating as an unregistered exchange, broker and clearing agency. The case was dismissed in February 2025.',
    ev: [['2023-06-06', 'Complaint filed', 'https://www.sec.gov/newsroom/press-releases/2023-102'], ['2025-02-27', 'SEC announces dismissal', 'https://www.sec.gov/newsroom/press-releases/2025-47']] }),
];
export const ARCHIVE: Incident[] = [...detailed, ...base].sort((a, b) => b.occurred - a.occurred);

/* Documented relationships for the graph. Every edge carries a source; nothing here is inferred. */
export interface Rel { from: string; to: string; type: 'Custody provider' | 'Stablecoin issuer' | 'Technology provider' | 'Blockchain network' | 'Owner'; label: string; url: string }
export const RELATIONS: Rel[] = [
  { from: 'coinbase', to: 'Circle', type: 'Stablecoin issuer', label: 'Co-founded the Centre Consortium behind USDC', url: 'https://en.wikipedia.org/wiki/USD_Coin' },
  { from: 'coinbase', to: 'Base', type: 'Blockchain network', label: 'Developed by Coinbase', url: 'https://en.wikipedia.org/wiki/Coinbase' },
  { from: 'gemini', to: 'Gemini dollar', type: 'Stablecoin issuer', label: 'Issues GUSD', url: 'https://en.wikipedia.org/wiki/Gemini_(cryptocurrency_exchange)' },
  { from: 'bitfinex', to: 'Tether', type: 'Stablecoin issuer', label: 'Shares ownership through iFinex', url: 'https://en.wikipedia.org/wiki/Bitfinex' },
  { from: 'binance', to: 'BNB Chain', type: 'Blockchain network', label: 'Launched by Binance', url: 'https://en.wikipedia.org/wiki/Binance' },
  { from: 'bybit', to: 'Safe{Wallet}', type: 'Technology provider', label: 'Multisig used by the wallet drained in February 2025', url: 'https://www.spark.money/tools/crypto-exchange-security-comparison' },
  { from: 'dmm', to: 'Ginco', type: 'Custody provider', label: 'Wallet provider targeted in the May 2024 theft', url: 'https://economy.ac/news/2026/11/202611300439' },
  { from: 'wazirx', to: 'BitGo', type: 'Custody provider', label: 'Custody after the October 2025 restart', url: 'https://en.wikipedia.org/wiki/2024_WazirX_hack' },
  { from: 'wazirx', to: 'Liminal', type: 'Custody provider', label: 'Provided the multisig custody interface in 2024', url: 'https://en.wikipedia.org/wiki/2024_WazirX_hack' },
  { from: 'bitstamp', to: 'Robinhood Markets', type: 'Owner', label: 'Acquired in 2025', url: 'https://en.wikipedia.org/wiki/Bitstamp' },
  { from: 'robinhood', to: 'Robinhood Markets', type: 'Owner', label: 'Parent company', url: 'https://en.wikipedia.org/wiki/Robinhood_Markets' },
  { from: 'upbit', to: 'Dunamu', type: 'Owner', label: 'Operator', url: 'https://en.wikipedia.org/wiki/Upbit' },
  { from: 'deribit', to: 'Coinbase Global', type: 'Owner', label: 'Acquired in 2025', url: 'https://en.wikipedia.org/wiki/Coinbase' },
  { from: 'coinbase', to: 'Coinbase Global', type: 'Owner', label: 'Parent company', url: 'https://en.wikipedia.org/wiki/Coinbase' },
];
