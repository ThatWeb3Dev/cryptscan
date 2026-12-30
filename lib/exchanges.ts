import type { Exchange } from './types';
/* id | name | country | lat,lon | site | aliases ; | llama slug | coingecko id | x = defunct
   Coordinates mark the listed jurisdiction (registration or main office), never the origin of an attack. */
const CEX = `
binance|Binance|United Arab Emirates|24.45,54.38|https://www.binance.com|Binance|binance-cex|binance
coinbase|Coinbase|United States|40.71,-74.01|https://www.coinbase.com|Coinbase||gdax
kraken|Kraken|United States|41.14,-104.82|https://www.kraken.com|Kraken||kraken
okx|OKX|Seychelles|-4.62,55.45|https://www.okx.com|OKX;OKEx|okx|okex
bybit|Bybit|United Arab Emirates|25.2,55.27|https://www.bybit.com|Bybit|bybit|bybit_spot
bitget|Bitget|Seychelles|-4.62,55.45|https://www.bitget.com|Bitget|bitget|bitget
kucoin|KuCoin|Seychelles|-4.62,55.45|https://www.kucoin.com|KuCoin|kucoin|kucoin
gate|Gate|Cayman Islands|19.3,-81.38|https://www.gate.com|Gate.io;Gate.com;Gate|gate|gate
mexc|MEXC|Seychelles|-4.62,55.45|https://www.mexc.com|MEXC|mexc|mxc
cryptocom|Crypto.com|Singapore|1.35,103.82|https://crypto.com|Crypto.com;Crypto-com|crypto-com|crypto_com
gemini|Gemini|United States|40.75,-73.98|https://www.gemini.com|Gemini|gemini|gemini
bitstamp|Bitstamp|Luxembourg|49.61,6.13|https://www.bitstamp.net|Bitstamp|bitstamp|bitstamp
htx|HTX|Seychelles|-4.62,55.45|https://www.htx.com|HTX;Huobi|htx|huobi
upbit|Upbit|South Korea|37.5,127.04|https://upbit.com|Upbit;Dunamu||upbit
bithumb|Bithumb|South Korea|37.5,127.02|https://www.bithumb.com|Bithumb||bithumb
coindcx|CoinDCX|India|19.08,72.88|https://coindcx.com|CoinDCX||
coinswitch|CoinSwitch|India|12.97,77.59|https://coinswitch.co|CoinSwitch||
wazirx|WazirX|India|19.1,72.87|https://wazirx.com|WazirX||wazirx
bitfinex|Bitfinex|British Virgin Islands|18.43,-64.62|https://www.bitfinex.com|Bitfinex|bitfinex|bitfinex
whitebit|WhiteBIT|Lithuania|54.69,25.28|https://whitebit.com|WhiteBIT||whitebit
bitvavo|Bitvavo|Netherlands|52.37,4.9|https://bitvavo.com|Bitvavo||bitvavo
robinhood|Robinhood Crypto|United States|37.45,-122.18|https://robinhood.com|Robinhood|robinhood|
bitpanda|Bitpanda|Austria|48.21,16.37|https://www.bitpanda.com|Bitpanda||bitpanda
paribu|Paribu|Turkey|41.01,28.98|https://www.paribu.com|Paribu||paribu
btcturk|BtcTurk|Turkey|41.03,28.97|https://www.btcturk.com|BtcTurk||btcturk
mercadobitcoin|Mercado Bitcoin|Brazil|-23.55,-46.63|https://www.mercadobitcoin.com.br|Mercado Bitcoin||mercado_bitcoin
brasilbitcoin|Brasil Bitcoin|Brazil|-23.6,-46.7|https://brasilbitcoin.com.br|Brasil Bitcoin||
bitmart|BitMart|Cayman Islands|19.3,-81.38|https://www.bitmart.com|BitMart||bitmart
bingx|BingX|Singapore|1.3,103.85|https://bingx.com|BingX||bingx
phemex|Phemex|Singapore|1.29,103.85|https://phemex.com|Phemex|phemex|phemex
poloniex|Poloniex|Seychelles|-4.62,55.45|https://poloniex.com|Poloniex||poloniex
coinex|CoinEx|Hong Kong|22.32,114.17|https://www.coinex.com|CoinEx||coinex|x
deribit|Deribit|United Arab Emirates|25.2,55.27|https://www.deribit.com|Deribit|deribit|deribit
nobitex|Nobitex|Iran|35.69,51.39|https://nobitex.ir|Nobitex||
swissborg|SwissBorg|Switzerland|46.52,6.63|https://swissborg.com|SwissBorg||
indodax|Indodax|Indonesia|-6.21,106.85|https://indodax.com|Indodax||indodax
bitrue|Bitrue|Singapore|1.35,103.82|https://www.bitrue.com|Bitrue||bitrue
bitopro|BitoPro|Taiwan|25.03,121.57|https://www.bitopro.com|BitoPro||bitopro
bigone|BigONE|Seychelles|-4.62,55.45|https://big.one|BigONE||bigone
woox|WOO X|Seychelles|-4.62,55.45|https://woox.io|WOO X||
ascendex|AscendEX|Singapore|1.29,103.85|https://ascendex.com|AscendEX;BitMax||bitmax
rain|Rain|Bahrain|26.23,50.58|https://www.rain.com|Rain Exchange;Rain||
bitflyer|bitFlyer|Japan|35.67,139.73|https://bitflyer.com|bitFlyer||bitflyer
coincheck|Coincheck|Japan|35.66,139.7|https://coincheck.com|Coincheck||coincheck
bitso|Bitso|Mexico|19.43,-99.13|https://bitso.com|Bitso||bitso
luno|Luno|United Kingdom|51.51,-0.13|https://www.luno.com|Luno||luno
exmo|EXMO|United Kingdom|51.51,-0.13|https://exmo.com|EXMO||exmo
cexio|CEX.IO|United Kingdom|51.52,-0.09|https://cex.io|CEX.IO||cex
ripio|Ripio|Argentina|-34.6,-58.38|https://www.ripio.com|Ripio||
coinone|Coinone|South Korea|37.52,126.93|https://coinone.co.kr|Coinone||coinone
btcmarkets|BTC Markets|Australia|-37.81,144.96|https://www.btcmarkets.net|BTC Markets||btcmarkets
valr|VALR|South Africa|-26.2,28.05|https://www.valr.com|VALR||valr
bitbns|Bitbns|India|12.97,77.59|https://bitbns.com|Bitbns||
bitpoint|BITPoint Japan|Japan|35.68,139.76|https://www.bitpoint.co.jp|BITPoint;BitPoint Japan||
m2|M2|United Arab Emirates|24.45,54.38|https://www.m2.com|M2 Exchange||
lykke|Lykke|Switzerland|47.17,8.52|https://www.lykke.com|Lykke|||x
grinex|Grinex|Kyrgyzstan|42.87,74.59|https://grinex.io|Grinex||
dmm|DMM Bitcoin|Japan|35.68,139.74|https://bitcoin.dmm.com|DMM Bitcoin|||x
mtgox|Mt. Gox|Japan|35.66,139.7|https://www.mtgox.com|Mt. Gox;Mt Gox;MtGox|||x
ftx|FTX|Bahamas|25.05,-77.35|https://www.ftx.com|FTX|||x
bitgrail|BitGrail|Italy|43.77,11.25|https://en.wikipedia.org/wiki/Nano_(cryptocurrency)|BitGrail|||x
liquid|Liquid|Japan|35.67,139.76|https://www.liquid.com|Liquid Global;Liquid Exchange;Liquid|||x
zaif|Zaif|Japan|34.69,135.5|https://zaif.jp|Zaif||zaif
coinbene|CoinBene|Singapore|1.35,103.82|https://www.coinbene.com|CoinBene|||x
coinrail|Coinrail|South Korea|37.55,126.99|https://coinrail.co.kr|Coinrail|||x
coinbin|Coinbin|South Korea|37.55,126.99|https://hacked.slowmist.io|Coinbin|||x
bilaxy|Bilaxy|Seychelles|-4.62,55.45|https://bilaxy.com|Bilaxy|||x
cryptopia|Cryptopia|New Zealand|-43.53,172.63|https://www.cryptopia.co.nz|Cryptopia|||x
gdac|GDAC|South Korea|37.5,127.04|https://www.gdac.com|GDAC|||x
cryptsy|Cryptsy|United States|26.46,-80.07|https://www.cryptsy.com|Cryptsy|||x
cointiger|CoinTiger|Singapore|1.35,103.82|https://www.cointiger.com|CoinTiger|||x
dragonex|DragonEx|Singapore|1.35,103.82|https://dragonex.io|DragonEx|||x
eterbase|Eterbase|Slovakia|48.15,17.11|https://eterbase.com|Eterbase|||x`;
const DEX = `
uniswap|Uniswap|https://uniswap.org|Uniswap
jupiter|Jupiter|https://jup.ag|Jupiter
raydium|Raydium|https://raydium.io|Raydium
pancakeswap|PancakeSwap|https://pancakeswap.finance|PancakeSwap
curve|Curve|https://curve.finance|Curve Finance;Curve
hyperliquid|Hyperliquid|https://hyperliquid.xyz|Hyperliquid
orca|Orca|https://www.orca.so|Orca
meteora|Meteora|https://meteora.ag|Meteora
dydx|dYdX|https://dydx.trade|dYdX
aerodrome|Aerodrome|https://aerodrome.finance|Aerodrome
balancer|Balancer|https://balancer.fi|Balancer
gmx|GMX|https://gmx.io|GMX
sushiswap|SushiSwap|https://www.sushi.com|SushiSwap;Sushi
drift|Drift|https://www.drift.trade|Drift Protocol;Drift
cetus|Cetus|https://www.cetus.zone|Cetus`;

export const EXCHANGES: Exchange[] = [
  ...CEX.trim().split('\n').map((l): Exchange => {
    const [id, name, country, ll, site, al, llama, cg, x] = l.split('|');
    const [lat, lon] = ll.split(',').map(Number);
    return { id, name, kind: 'cex', country, lat, lon, site, aliases: al.split(';'), llama: llama || undefined, cg: cg || undefined, defunct: x === 'x' };
  }),
  ...DEX.trim().split('\n').map((l): Exchange => {
    const [id, name, site, al] = l.split('|');
    return { id, name, kind: 'dex', country: 'Protocol, no single jurisdiction', lat: null, lon: null, site, aliases: al.split(';') };
  }),
];
export const byId = new Map(EXCHANGES.map((e) => [e.id, e]));

/* Names that are ordinary words need extra context before a headline counts as being about them. */
const AMBIGUOUS = new Set(['gate', 'gemini', 'liquid', 'rain', 'm2', 'curve', 'jupiter', 'orca', 'drift', 'balancer', 'luno', 'kraken']);
const CONTEXT = /crypto|exchange|bitcoin|token|wallet|withdraw|trading|stablecoin|defi|protocol|hack|exploit/i;
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const matchers = EXCHANGES.flatMap((e) => e.aliases.map((a) => ({ id: e.id, a, re: new RegExp(`(^|[^\\p{L}\\p{N}])${esc(a)}(?=$|[^\\p{L}\\p{N}])`, 'u') })));
export function findExchanges(text: string, context = text): string[] {
  const hits = new Set<string>();
  for (const m of matchers) {
    if (!m.re.test(text)) continue;
    if (AMBIGUOUS.has(m.id)) {
      if (!CONTEXT.test(context)) continue;
      if (m.id === 'gemini' && /google|deepmind|\bAI model|chatbot/i.test(context)) continue;
    }
    hits.add(m.id);
  }
  return [...hits];
}
export function matchName(name: string): Exchange | undefined {
  const n = name.toLowerCase().trim();
  return EXCHANGES.find((e) => e.aliases.some((a) => { const x = a.toLowerCase(); return n === x || n.startsWith(x + ':') || n.startsWith(x + ' ') || n.startsWith(x + '.'); }));
}
