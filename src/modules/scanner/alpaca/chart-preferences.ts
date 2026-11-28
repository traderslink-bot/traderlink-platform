import { additionalIndicator, additionalChartIndicatorTypes, advancedChartIndicatorTypes, standardChartIndicatorTypes, type ChartIndicatorType } from './chart-indicator-catalog';
import {CHART_CALCULATION_TIMEFRAMES,CHART_TIMEFRAMES,type ChartCalculationTimeframe,type ChartTimeframe} from './candles';
import { EXCHANGE_CHART_TIME_ZONE, parseChartTimeZone } from './chart-time-zone';
export const MAX_CHART_PREFERENCE_BYTES=64*1024;
export const INDICATOR_TYPES: readonly IndicatorType[] = [...standardChartIndicatorTypes, ...additionalChartIndicatorTypes, ...advancedChartIndicatorTypes];
export type IndicatorType = ChartIndicatorType;
export type IndicatorDefinitionRevisions = Partial<Record<IndicatorType, number>>;
export type IndicatorDisplayAction = 'hidden' | 'enabled';
type IndicatorDisplayChoice = { value: boolean; revision: number };
export type IndicatorDisplayChoices = Partial<Record<IndicatorType, Partial<Record<IndicatorDisplayAction, IndicatorDisplayChoice>>>>;

export function indicatorDisplayChoice(
 defaults: IndicatorDisplayChoices | undefined,
 chart: IndicatorDisplayChoices | undefined,
 type: IndicatorType,
 action: IndicatorDisplayAction,
): boolean | undefined {
 const accountChoice = defaults?.[type]?.[action];
 const chartChoice = chart?.[type]?.[action];
 return chartChoice?.revision === (accountChoice?.revision ?? 0) ? chartChoice.value : accountChoice?.value;
}

export function changeIndicatorDisplayChoice(
 choices: IndicatorDisplayChoices | undefined,
 type: IndicatorType,
 action: IndicatorDisplayAction,
 value: boolean,
 revision: number,
): IndicatorDisplayChoices {
 return { ...choices, [type]: { ...choices?.[type], [action]: { value, revision } } };
}
export const PRICE_SOURCES=["close","open","high","low","hl2","hlc3","ohlc4","hlcc4"] as const;
export const VWAP_ANCHORS=["Session","Week","Month","Quarter","Year","Decade","Century","Splits","Dividends"] as const;
export const MA_TYPES=["SMA","EMA","RMA","WMA","VWMA"] as const;
export type PriceSource=typeof PRICE_SOURCES[number];
export type MaType=typeof MA_TYPES[number];
export type VwapBandLevel={enabled:boolean;multiplier:number;fillVisible:boolean;fillColor:string;fillOpacity:number};
export type VwapBands={mode:'Standard deviation'|'Percentage';levels:[VwapBandLevel,VwapBandLevel,VwapBandLevel]};
export const VWAP_BAND_COLORS=['#4caf50','#808000','#089981'] as const;
export function defaultVwapBands(firstEnabled=true):VwapBands{
 const level=(index:number):VwapBandLevel=>({enabled:index===0&&firstEnabled,multiplier:index+1,fillVisible:true,fillColor:VWAP_BAND_COLORS[index],fillOpacity:5});
 return {mode:'Standard deviation',levels:[level(0),level(1),level(2)]};
}
export const INDICATOR_LINE_WIDTHS = [1, 2, 3, 4] as const;
export type IndicatorLineWidth = typeof INDICATOR_LINE_WIDTHS[number];
export type PlotStyle={visible?:boolean;color?:string;width?:IndicatorLineWidth;overlayWidth?:IndicatorLineWidth;style?:0|1|2};
export type IndicatorOutput={precision?:number;priceScaleLabels?:boolean;statusLineValues:boolean};
export type ChartIndicator={output?:IndicatorOutput;id:string;type:IndicatorType;period:number;color:string;width:1|2|3;anchor?:typeof VWAP_ANCHORS[number];hideOnDaily?:boolean;vwapBands?:VwapBands;offset?:number;calculationTimeframe?:ChartCalculationTimeframe;waitForClose?:boolean;timeframes?:ChartTimeframe[];source?:PriceSource;visible?:boolean;fastLength?:number;slowLength?:number;signalLength?:number;oscillatorMa?:"SMA"|"EMA";signalMa?:"SMA"|"EMA";deviation?:number;basisMa?:MaType;levels?:{upper:number;middle:number;lower:number};smoothing?:{type:MaType|"None"|"SMA+BB";length:number;deviation:number};plots?:Record<string,PlotStyle>};
export const MAX_SAVED_INDICATOR_PRESETS = 20;
export const MAX_SAVED_INDICATOR_PRESET_BYTES = 32 * 1024;
export const MAX_INDICATOR_PRESET_NAME_LENGTH = 60;
export type SavedIndicatorPreset = { id: string; name: string; type: IndicatorType; indicators: ChartIndicator[] };
export type ChartCrosshairMode = "price" | "normal" | "nearest" | `indicator:${string}:${string}`;
// The retired crosshairTarget field is ignored so existing accounts start in free movement.
export const DEFAULT_CHART_CROSSHAIR_MODE: ChartCrosshairMode = "normal";
export type ChartPriceAdjustment = "split" | "raw";
export const CHART_PRICE_STYLES = {
 candles: "Candlesticks",
 hollow: "Hollow Candles",
 heikinAshi: "Heikin Ashi",
 bars: "OHLC Bars",
 line: "Line",
 area: "Area",
 hlcArea: "High–Low–Close Area",
 stepLine: "Step Line",
 baseline: "Baseline",
 columns: "Columns",
 renko: "Renko",
 range: "Range Bars",
} as const;
export const isReviewChartStyle = (kind: unknown) =>
 typeof kind === "string" && Object.hasOwn(CHART_PRICE_STYLES, kind) &&
 kind !== "candles" && kind !== "bars" && kind !== "line";
export type ChartPreferences={version:1;movementStep?:number;indicatorDisplay?:IndicatorDisplayChoices;indicatorDefinitionRevisions?:IndicatorDefinitionRevisions;priceAdjustment?:ChartPriceAdjustment;alwaysShowDrawingToolbar?:boolean;autosaveDrawings?:boolean;crosshairMode?:ChartCrosshairMode;timeframe:ChartTimeframe;theme:'auto'|'light'|'dark';kind:keyof typeof CHART_PRICE_STYLES;grid:boolean;volume:boolean;volumeHeight:number;logarithmic:boolean;priceScaleByTimeframe?:Partial<Record<ChartTimeframe,boolean>>;autoScale:boolean;scalePriceOnly?:boolean;indicatorPriceScaleLabels?:boolean;indicatorOverlayLineWidth?:IndicatorLineWidth;timezone:string;upColor:string;downColor:string;premarket:boolean;regular:boolean;postmarket:boolean;overnight?:boolean;indicators:ChartIndicator[];savedIndicatorPresets?:SavedIndicatorPreset[];favoriteIndicators?:IndicatorType[];pinnedDrawingTools?:string[]};
export const DEFAULT_CHART_PREFERENCES:ChartPreferences={version:1,crosshairMode:DEFAULT_CHART_CROSSHAIR_MODE,timeframe:'1m',theme:'auto',kind:'candles',grid:true,volume:true,volumeHeight:20,logarithmic:false,autoScale:true,timezone:EXCHANGE_CHART_TIME_ZONE,upColor:'#16a085',downColor:'#e45757',premarket:true,regular:true,postmarket:true,indicators:[]};
// Legacy account-wide logarithmic values are deliberately ignored by this policy.
// An absent per-timeframe choice adopts the new defaults for every account.
export function chartLogarithmic(preferences: Pick<ChartPreferences,'priceScaleByTimeframe'>, timeframe: ChartTimeframe): boolean {
 return preferences.priceScaleByTimeframe?.[timeframe] ?? ['1D','1W','1M','1Y'].includes(timeframe);
}
export function setChartLogarithmic(preferences:ChartPreferences,timeframe:ChartTimeframe,value:boolean):ChartPreferences {
 return {...preferences,priceScaleByTimeframe:{...preferences.priceScaleByTimeframe,[timeframe]:value}};
}
export function indicatorPriceScaleLabels(preferences:ChartPreferences,indicator:ChartIndicator):boolean {
 return indicator.output?.priceScaleLabels??preferences.indicatorPriceScaleLabels??false;
}
export function setAllIndicatorPriceScaleLabels(preferences:ChartPreferences,visible:boolean):ChartPreferences {
 return {...preferences,indicatorPriceScaleLabels:visible,indicators:preferences.indicators.map(indicator=>
  indicator.output?.priceScaleLabels===undefined?indicator:{...indicator,output:{...indicator.output,priceScaleLabels:undefined}})};
}
export function isPriceOverlayIndicator(type: IndicatorType): boolean {
 return type === 'EMA' || type === 'SMA' || type === 'VWAP' || type === 'Bollinger' || additionalIndicator(type)?.overlay === true;
}

export function withoutOverlayWidthOverrides(indicator: ChartIndicator): ChartIndicator {
 if (!isPriceOverlayIndicator(indicator.type) || !indicator.plots) return indicator;
 const plots = Object.fromEntries(Object.entries(indicator.plots).map(([key, plot]) => {
  const style = { ...plot };
  delete style.overlayWidth;
  return [key, style] as const;
 }).filter(([, plot]) => Object.keys(plot).length));
 return { ...indicator, plots: Object.keys(plots).length ? plots : undefined };
}

export function setAllIndicatorOverlayWidths(preferences: ChartPreferences, width: IndicatorLineWidth): ChartPreferences {
 return {
  ...preferences,
  indicatorOverlayLineWidth: width,
  indicators: preferences.indicators.map(withoutOverlayWidthOverrides),
  savedIndicatorPresets: preferences.savedIndicatorPresets?.map(preset =>
   ({ ...preset, indicators: preset.indicators.map(withoutOverlayWidthOverrides) })),
 };
}

export function parseChartPreferences(value:unknown):ChartPreferences{
 if(!value||typeof value!=='object')throw Error('invalid_preferences');const p=value as ChartPreferences;
 if(p.movementStep!==undefined&&(!Number.isFinite(p.movementStep)||p.movementStep<0.0001||p.movementStep>100||Math.abs(p.movementStep*10000-Math.round(p.movementStep*10000))>1e-8))throw Error("invalid_preferences");
 if(p.version!==1||!CHART_TIMEFRAMES.includes(p.timeframe)||!['auto','light','dark'].includes(p.theme)||(typeof p.kind!=='string'||!Object.hasOwn(CHART_PRICE_STYLES,p.kind))||!Number.isInteger(p.volumeHeight)||p.volumeHeight<10||p.volumeHeight>40)throw Error('invalid_preferences');
 for(const key of ['grid','volume','logarithmic','autoScale','premarket','regular','postmarket'] as const)if(typeof p[key]!=='boolean')throw Error('invalid_preferences');
 if(!p.premarket&&!p.regular&&!p.postmarket)throw Error('invalid_preferences');
 const timezone=parseChartTimeZone(p.timezone);
 const color=(s:unknown)=>typeof s==='string'&&/^#[a-f0-9]{6}$/i.test(s);
 if(p.overnight!==undefined&&typeof p.overnight!=='boolean')throw Error('invalid_preferences');
 if(p.autosaveDrawings!==undefined&&typeof p.autosaveDrawings!=='boolean')throw Error('invalid_preferences');
 if(p.alwaysShowDrawingToolbar!==undefined&&typeof p.alwaysShowDrawingToolbar!=='boolean')throw Error('invalid_preferences');
 if(p.indicatorOverlayLineWidth!==undefined&&!INDICATOR_LINE_WIDTHS.includes(p.indicatorOverlayLineWidth))throw Error('invalid_preferences');
 if(p.indicatorPriceScaleLabels!==undefined&&typeof p.indicatorPriceScaleLabels!=='boolean')throw Error('invalid_preferences');
 if(p.crosshairMode!==undefined&&(typeof p.crosshairMode!=="string"||!/^(?:price|normal|nearest|indicator:[A-Za-z0-9_-]{1,80}:[A-Za-z0-9_-]{1,40})$/u.test(p.crosshairMode)))throw Error('invalid_preferences');
 if(p.priceAdjustment!==undefined&&p.priceAdjustment!=='split'&&p.priceAdjustment!=='raw')throw Error('invalid_preferences');
 if(p.scalePriceOnly!==undefined&&typeof p.scalePriceOnly!=='boolean')throw Error('invalid_preferences');
 if(!color(p.upColor)||!color(p.downColor)||!Array.isArray(p.indicators)||p.indicators.length>20)throw Error('invalid_preferences');
 if(p.priceScaleByTimeframe!==undefined&&(!p.priceScaleByTimeframe||typeof p.priceScaleByTimeframe!=='object'||Array.isArray(p.priceScaleByTimeframe)||Object.entries(p.priceScaleByTimeframe).some(([frame,value])=>!CHART_TIMEFRAMES.includes(frame as ChartTimeframe)||typeof value!=='boolean')))throw Error('invalid_preferences');
 const indicatorDisplay = p.indicatorDisplay === undefined ? undefined : parseIndicatorDisplayChoices(p.indicatorDisplay);
 const indicatorDefinitionRevisions = p.indicatorDefinitionRevisions;
 if (indicatorDefinitionRevisions !== undefined &&
     (!indicatorDefinitionRevisions || typeof indicatorDefinitionRevisions !== 'object' || Array.isArray(indicatorDefinitionRevisions) ||
      Object.entries(indicatorDefinitionRevisions).some(([type, revision]) =>
       !INDICATOR_TYPES.includes(type as IndicatorType) || !Number.isSafeInteger(revision) || revision < 1))) throw Error('invalid_preferences');
 const favorites = p.favoriteIndicators;
 if (favorites !== undefined && (!Array.isArray(favorites) || favorites.length > INDICATOR_TYPES.length ||
     new Set(favorites).size !== favorites.length || favorites.some(type => !INDICATOR_TYPES.includes(type)))) throw Error('invalid_preferences');
 const pins = p.pinnedDrawingTools;
 if (pins !== undefined && (!Array.isArray(pins) || pins.length > 128 || new Set(pins).size !== pins.length ||
     pins.some(tool => typeof tool !== "string" || !/^[a-z][a-zA-Z]{0,39}$/.test(tool)))) throw Error('invalid_preferences');
 const presets = p.savedIndicatorPresets === undefined ? undefined : parseSavedIndicatorPresets(p.savedIndicatorPresets);
 return {version:1,...(p.movementStep!==undefined?{movementStep:p.movementStep}:{}),...(indicatorDisplay?{indicatorDisplay}:{}),...(indicatorDefinitionRevisions?{indicatorDefinitionRevisions:{...indicatorDefinitionRevisions}}:{}),...(p.priceAdjustment!==undefined?{priceAdjustment:p.priceAdjustment}:{}),...(p.autosaveDrawings!==undefined?{autosaveDrawings:p.autosaveDrawings}:{}),...(p.alwaysShowDrawingToolbar!==undefined?{alwaysShowDrawingToolbar:p.alwaysShowDrawingToolbar}:{}),crosshairMode:p.crosshairMode??DEFAULT_CHART_CROSSHAIR_MODE,timeframe:p.timeframe,theme:p.theme,kind:p.kind,grid:p.grid,volume:p.volume,volumeHeight:p.volumeHeight,logarithmic:p.logarithmic,...(p.priceScaleByTimeframe?{priceScaleByTimeframe:{...p.priceScaleByTimeframe}}:{}),autoScale:p.autoScale,...(p.indicatorOverlayLineWidth!==undefined?{indicatorOverlayLineWidth:p.indicatorOverlayLineWidth}:{}),...(p.indicatorPriceScaleLabels!==undefined?{indicatorPriceScaleLabels:p.indicatorPriceScaleLabels}:{}),...(p.scalePriceOnly!==undefined?{scalePriceOnly:p.scalePriceOnly}:{}),timezone,upColor:p.upColor,downColor:p.downColor,premarket:p.premarket,regular:p.regular,postmarket:p.postmarket,...(p.overnight!==undefined?{overnight:p.overnight}:{}),indicators:parseIndicators(p.indicators),...(favorites?{favoriteIndicators:[...favorites]}:{}),...(pins?{pinnedDrawingTools:[...pins]}:{}),...(presets?.length ? {savedIndicatorPresets:presets} : {})};
}

function parseIndicatorDisplayChoices(raw: unknown): IndicatorDisplayChoices {
 if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('invalid_preferences');
 const result: IndicatorDisplayChoices = {};
 for (const [type, value] of Object.entries(raw)) {
  if (!INDICATOR_TYPES.includes(type as IndicatorType) || !value || typeof value !== 'object' || Array.isArray(value)) throw Error('invalid_preferences');
  const choices: NonNullable<IndicatorDisplayChoices[IndicatorType]> = {};
  for (const [action, choice] of Object.entries(value)) {
   if ((action !== 'enabled' && action !== 'hidden') || !choice || typeof choice !== 'object' ||
       !('value' in choice) || !('revision' in choice)) throw Error('invalid_preferences');
   const { value: enabled, revision } = choice;
   if (typeof enabled !== 'boolean' || typeof revision !== 'number' ||
       !Number.isSafeInteger(revision) || revision < 1) throw Error('invalid_preferences');
   choices[action] = { value: enabled, revision };
  }
  result[type as IndicatorType] = choices;
 }
 return result;
}

export function parseIndicators(indicators: ChartIndicator[]): ChartIndicator[] {
 const color=(s:unknown)=>typeof s==='string'&&/^#[a-f0-9]{6}$/i.test(s);
 const ids=new Set<string>();for(const i of indicators){if(!i||typeof i.id!=='string'||!/^[-a-zA-Z0-9]{1,80}$/.test(i.id)||ids.has(i.id)||!INDICATOR_TYPES.includes(i.type)||!Number.isInteger(i.period)||i.period<1||i.period>10000||!color(i.color)||![1,2,3].includes(i.width))throw Error('invalid_preferences');ids.add(i.id);
 const definition = additionalIndicator(i.type);
 if (i.period < (definition?.minPeriod ?? 1) || i.period > (definition?.maxPeriod ?? 10000)) throw Error('invalid_preferences');
 for (const [field, , , maximum] of definition?.inputs ?? []) {
  if (maximum !== undefined && (i[field] ?? 1) > maximum) throw Error('invalid_preferences');
 }
 if (definition?.profile && i.deviation !== undefined && i.deviation < 1) throw Error('invalid_preferences');
 if(i.output!==undefined&&(!i.output||typeof i.output!=='object'||i.output.priceScaleLabels!==undefined&&typeof i.output.priceScaleLabels!=='boolean'||typeof i.output.statusLineValues!=='boolean'||i.output.precision!==undefined&&(!Number.isInteger(i.output.precision)||i.output.precision<0||i.output.precision>16)))throw Error('invalid_preferences');
 if(i.vwapBands!==undefined){
  const bands=i.vwapBands;
  if(i.type!=='VWAP'||!bands||!['Standard deviation','Percentage'].includes(bands.mode)||!Array.isArray(bands.levels)||bands.levels.length!==3)throw Error('invalid_preferences');
  for(const level of bands.levels)if(!level||typeof level.enabled!=='boolean'||!Number.isFinite(level.multiplier)||level.multiplier<0||typeof level.fillVisible!=='boolean'||!color(level.fillColor)||!Number.isFinite(level.fillOpacity)||level.fillOpacity<0||level.fillOpacity>100)throw Error('invalid_preferences');
 }
 if(i.offset!==undefined&&(!Number.isInteger(i.offset)||i.offset< -500||i.offset>500)||i.calculationTimeframe!==undefined&&!CHART_CALCULATION_TIMEFRAMES.includes(i.calculationTimeframe)||i.waitForClose!==undefined&&typeof i.waitForClose!=='boolean')throw Error('invalid_preferences');
 if(i.timeframes!==undefined&&(!Array.isArray(i.timeframes)||i.timeframes.length>CHART_TIMEFRAMES.length||new Set(i.timeframes).size!==i.timeframes.length||i.timeframes.some(frame=>!CHART_TIMEFRAMES.includes(frame))))throw Error("invalid_preferences");
 if(i.anchor!==undefined&&!VWAP_ANCHORS.includes(i.anchor)||i.hideOnDaily!==undefined&&typeof i.hideOnDaily!=='boolean')throw Error('invalid_preferences');
 if(i.source!==undefined&&!PRICE_SOURCES.includes(i.source))throw Error('invalid_preferences');
 if(i.visible!==undefined&&typeof i.visible!=='boolean')throw Error('invalid_preferences');
 for(const key of ['fastLength','slowLength','signalLength'] as const)if(i[key]!==undefined&&(!Number.isInteger(i[key])||i[key]!<1||i[key]!>10000))throw Error('invalid_preferences');
 if(i.oscillatorMa!==undefined&&!['SMA','EMA'].includes(i.oscillatorMa)||i.signalMa!==undefined&&!['SMA','EMA'].includes(i.signalMa)||i.basisMa!==undefined&&!MA_TYPES.includes(i.basisMa))throw Error('invalid_preferences');
 if(i.deviation!==undefined&&(!Number.isFinite(i.deviation)||i.deviation<=0||i.deviation>100))throw Error('invalid_preferences');
 if(i.levels!==undefined&&(!i.levels||typeof i.levels!=='object'||![i.levels.upper,i.levels.middle,i.levels.lower].every(v=>Number.isFinite(v)&&v>=0&&v<=100)||i.levels.lower>=i.levels.middle||i.levels.middle>=i.levels.upper))throw Error('invalid_preferences');
 if(i.smoothing!==undefined&&(!i.smoothing||typeof i.smoothing!=='object'||![...MA_TYPES,"None","SMA+BB"].includes(i.smoothing.type)||!Number.isInteger(i.smoothing.length)||i.smoothing.length<1||i.smoothing.length>10000||!Number.isFinite(i.smoothing.deviation)||i.smoothing.deviation<=0||i.smoothing.deviation>100))throw Error("invalid_preferences");
 if(i.plots!==undefined){if(!i.plots||typeof i.plots!=='object'||Array.isArray(i.plots)||Object.keys(i.plots).length>16)throw Error('invalid_preferences');for(const [key,plot]of Object.entries(i.plots)){if(!/^[a-z0-9-]{1,30}$/.test(key)||!plot||typeof plot!=='object'||plot.visible!==undefined&&typeof plot.visible!=='boolean'||plot.color!==undefined&&!color(plot.color)||plot.width!==undefined&&!INDICATOR_LINE_WIDTHS.includes(plot.width)||plot.overlayWidth!==undefined&&(!isPriceOverlayIndicator(i.type)||!INDICATOR_LINE_WIDTHS.includes(plot.overlayWidth))||plot.style!==undefined&&![0,1,2].includes(plot.style))throw Error('invalid_preferences');}}
 }
 return indicators.map(i=>({id:i.id,type:i.type,period:i.period,color:i.color,width:i.width,
 ...(i.output?{output:{...(i.output.priceScaleLabels!==undefined?{priceScaleLabels:i.output.priceScaleLabels}:{}),statusLineValues:i.output.statusLineValues,...(i.output.precision!==undefined?{precision:i.output.precision}:{})}}:{}),
 ...(i.vwapBands?{vwapBands:{mode:i.vwapBands.mode,levels:i.vwapBands.levels.map(level=>({enabled:level.enabled,multiplier:level.multiplier,fillVisible:level.fillVisible,fillColor:level.fillColor,fillOpacity:level.fillOpacity})) as VwapBands['levels']}}:{}),
 ...(i.offset!==undefined?{offset:i.offset}:{}),...(i.calculationTimeframe!==undefined?{calculationTimeframe:i.calculationTimeframe}:{}),...(i.waitForClose!==undefined?{waitForClose:i.waitForClose}:{}),
 ...(i.timeframes!==undefined?{timeframes:[...i.timeframes]}:{}),
 ...(i.anchor!==undefined?{anchor:i.anchor}:{}),...(i.hideOnDaily!==undefined?{hideOnDaily:i.hideOnDaily}:{}),
 ...(i.source!==undefined?{source:i.source}:{}),...(i.visible!==undefined?{visible:i.visible}:{}),
 ...Object.fromEntries((['fastLength','slowLength','signalLength','oscillatorMa','signalMa','deviation','basisMa'] as const).filter(key=>i[key]!==undefined).map(key=>[key,i[key]])),
 ...(i.smoothing?{smoothing:{type:i.smoothing.type,length:i.smoothing.length,deviation:i.smoothing.deviation}}:{}),
 ...(i.levels?{levels:{upper:i.levels.upper,middle:i.levels.middle,lower:i.levels.lower}}:{}),
 ...(i.plots?{plots:Object.fromEntries(Object.entries(i.plots).map(([key,value])=>[key,{...(value.visible!==undefined?{visible:value.visible}:{}),...(value.color!==undefined?{color:value.color}:{}),...(value.width!==undefined?{width:value.width}:{}),...(value.overlayWidth!==undefined?{overlayWidth:value.overlayWidth}:{}),...(value.style!==undefined?{style:value.style}:{})}]))}:{})}));
}

function parseSavedIndicatorPresets(value: unknown): SavedIndicatorPreset[] {
 if (!Array.isArray(value) || value.length > MAX_SAVED_INDICATOR_PRESETS) throw Error('invalid_preferences');
 const ids = new Set<string>(), names = new Set<string>();
 const presets = value.map((preset): SavedIndicatorPreset => {
  if (!preset || typeof preset !== 'object' || typeof preset.id !== 'string' ||
      !/^[-a-zA-Z0-9]{1,80}$/.test(preset.id) || ids.has(preset.id) ||
      typeof preset.name !== 'string' || !INDICATOR_TYPES.includes(preset.type) ||
      !Array.isArray(preset.indicators) || !preset.indicators.length || preset.indicators.length > 20) {
   throw Error('invalid_preferences');
  }
  const name = preset.name.trim(), key = `${preset.type}:${name.toLowerCase()}`;
  if (!name || name.length > MAX_INDICATOR_PRESET_NAME_LENGTH || /[\u0000-\u001f\u007f]/u.test(name) || names.has(key)) {
   throw Error('invalid_preferences');
  }
  const indicators = parseIndicators(preset.indicators);
  if (indicators.some(indicator => indicator.type !== preset.type)) throw Error('invalid_preferences');
  ids.add(preset.id);
  names.add(key);
  return { id: preset.id, name, type: preset.type, indicators };
 });
 if (new TextEncoder().encode(JSON.stringify(presets)).length > MAX_SAVED_INDICATOR_PRESET_BYTES) {
  throw Error('invalid_preferences');
 }
 return presets;
}
