import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { loadSource } from './loadSource.mts';
const require=createRequire(import.meta.url);
const tokens=require('../tokens/designTokens.js');
const config=require('../../../tailwind.config.js');
function contrast(a:string,b:string){const l=(s:string)=>s.slice(1).match(/../g)!.map(x=>parseInt(x,16)/255).map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4).reduce((s,x,i)=>s+x*[0.2126,0.7152,0.0722][i],0);const x=l(a),y=l(b);return(Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);}
test('theme readers and generated utility colors share contrast-tested semantic tokens',()=>{
 const {THEME_COLORS}=loadSource('src/shared/hooks/useTheme.ts',{'react':{},'react-native':{},nativewind:{},'../stores/theme.store':{}});
 for(const scheme of ['light','dark']){const p=tokens.palettes[scheme];assert.deepEqual(THEME_COLORS[scheme],p);for(const key of ['text','textSecondary','textMuted'])assert.ok(contrast(p[key],p.background)>=4.5);assert.ok(contrast(p.border,p.background)>=3);assert.equal(config.theme.extend.colors[scheme==='light'?'page':'page-dark'],p.background);}
});
test('Tailwind compiles responsive type roles and canonical spacing but rejects off-scale spacing',async()=>{
 const postcss=require('postcss'),tailwind=require('tailwindcss');
 const result=await postcss([tailwind({...config,content:[{raw:'bg-page dark:bg-page-dark text-quote-hero md:text-quote-hero-wide p-4 gap-6 p-5'}]})]).process('@tailwind utilities;',{from:undefined});
 assert.match(result.css,/font-size: 24px/);assert.match(result.css,/font-size: 28px/);assert.match(result.css,/padding: 16px/);assert.match(result.css,/gap: 24px/);assert.doesNotMatch(result.css,/\.p-5\s*\{/);
});
test('reaction icons use the specified glyphs at full opacity',()=>{
 const glyphs={Lightbulb:()=>null,Zap:()=>null,Waves:()=>null,Feather:()=>null,Sparkles:()=>null};
 const {ReactionIcon}=loadSource('src/features/reactions/components/ReactionIcons.tsx',{'lucide-react-native':glyphs,'../../../shared/hooks/useTheme':{useThemeColors:()=>({colors:{textMuted:'#6B6B6B'}})}});
 const types=['insightful','empowering','resonant','artistic','clap'];
 for(let i=0;i<types.length;i++){const icon=ReactionIcon({type:types[i]});assert.equal(icon.type,Object.values(glyphs)[i]);assert.equal(icon.props.opacity,undefined);assert.equal(icon.props.color,'#6B6B6B');}
});
test('current UI passes spacing and avatar-only import guardrails',()=>{assert.match(execFileSync(process.execPath,['scripts/check-ui.cjs'],{encoding:'utf8'}),/passed/);});

test('people lists keep list semantics while quote feeds opt into feed semantics',()=>{
 const {LazyFlatList}=loadSource('src/shared/components/LazyFlatList.tsx',{'react':{useState:()=>[false,()=>{}],useCallback:(fn:unknown)=>fn},'react-native':{FlatList:'FlatList',View:'View',Pressable:'Pressable'},'./Typography':{Text:'Text'},'./ListSkeleton':{ListSkeleton:'Skeleton'},'./RequestState':{RequestState:'RequestState'},'../hooks/useTheme':{useThemeColors:()=>({colors:{}})}});
 const props={data:[],isLoading:false,hasNextPage:false,isFetchingNextPage:false,empty:null};
 assert.equal(LazyFlatList(props).props.role,'list');assert.equal(LazyFlatList({...props,feed:true}).props.role,'feed');
});
