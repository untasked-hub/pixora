<script setup lang="ts">
import {ref,computed} from 'vue'
import {contrastReport} from '../contrast'
import {COLOR_THEMES,type ColorTheme,applyThemeToPage,applyThemeToDesign} from '../themes'
import {type Element,type Page,type Design,type AlignMode,type DistributeAxis,type GradientPreset,type PagePattern,CANVAS_PRESETS,CURATED_FONTS,PALETTE_SWATCHES,GRADIENT_PRESETS,PAGE_PATTERNS,resizeDesign,isTextClipped,wrapTextLines,fitTextSize} from '../design'
import {Copy,Lock,LockOpen,Trash2,Paintbrush,ClipboardPaste,Pipette,AlignStartVertical,AlignCenterVertical,AlignEndVertical,AlignStartHorizontal,AlignCenterHorizontal,AlignEndHorizontal,AlignHorizontalSpaceBetween,AlignVerticalSpaceBetween,AlignLeft,AlignCenter,AlignRight,AlertTriangle,Crop} from 'lucide-vue-next'
const props=defineProps<{item?:Element;selectionCount?:number;canPasteStyle?:boolean;page:Page;design:Design}>()
const emit=defineEmits<{commit:[];duplicate:[];remove:[];copyStyle:[];pasteStyle:[];eyedropper:[];cropImage:[];align:[mode:AlignMode];distribute:[axis:DistributeAxis]}>()
const smartResize=ref(true)
const themeAllPages=ref(false)
function selectTheme(theme:ColorTheme){
 if(themeAllPages.value)applyThemeToDesign(props.design,theme)
 else applyThemeToPage(props.page,theme,props.design.width,props.design.height)
 emit('commit')
}
function toggleLock(){if(!props.item)return;props.item.locked=!props.item.locked;emit('commit')}
function flip(axis:'flipX'|'flipY'){if(!props.item)return;const on=!(props.item[axis]||false);if(on)props.item[axis]=true;else delete props.item[axis];emit('commit')}
const contrast=computed(()=>props.item&&props.item.type==='text'?contrastReport(props.item.fill,props.page.bg,{size:props.item.size||16,weight:props.item.weight||400,gradient:!!props.page.gradient,pattern:!!props.page.pattern&&props.page.pattern!=='none'}):null)
const clipped=computed(()=>props.item&&props.item.type==='text'?isTextClipped(props.item):false)
const hasCrop=computed(()=>!!(props.item&&props.item.type==='image'&&((props.item.cropX??0)>0||(props.item.cropY??0)>0||(props.item.cropW??1)<1||(props.item.cropH??1)<1)))
function fixContrast(){if(props.item&&contrast.value?.suggestion){props.item.fill=contrast.value.suggestion;emit('commit')}}
function fitClippedText(){if(!props.item||props.item.type!=='text')return;props.item.fitText=true;emit('commit')}
function expandTextBox(){
 if(!props.item||props.item.type!=='text')return
 const fs=fitTextSize(props.item)
 const lh=typeof props.item.lineHeight==='number'&&Number.isFinite(props.item.lineHeight)?props.item.lineHeight:1.2
 const lines=wrapTextLines(props.item,fs)
 const needed=Math.ceil((lines.length<=1?fs:(lines.length-1)*fs*lh+fs)+8)
 props.item.h=Math.min(10000,Math.max(props.item.h,needed))
 emit('commit')
}
function resetCrop(){
 if(!props.item||props.item.type!=='image')return
 delete props.item.cropX;delete props.item.cropY;delete props.item.cropW;delete props.item.cropH
 emit('commit')
}
const activePreset=computed(()=>CANVAS_PRESETS.find(p=>p.width===props.design.width&&p.height===props.design.height)?.id||'custom')
function number(key:keyof Element,event:Event,min:number,max:number){if(!props.item)return;const n=Number((event.target as HTMLInputElement).value);if(Number.isFinite(n)){(props.item as any)[key]=Math.max(min,Math.min(max,n));emit('commit')}}
function dimension(key:'width'|'height',event:Event){const n=Number((event.target as HTMLInputElement).value);if(Number.isFinite(n)){resizeDesign(props.design,key==='width'?n:props.design.width,key==='height'?n:props.design.height,smartResize.value);emit('commit')}}
function applyPreset(event:Event){const id=(event.target as HTMLSelectElement).value;const preset=CANVAS_PRESETS.find(p=>p.id===id);if(!preset)return;resizeDesign(props.design,preset.width,preset.height,smartResize.value);emit('commit')}
function toggleShadow(event:Event){if(!props.item)return;const on=(event.target as HTMLInputElement).checked;props.item.shadow=on;if(on){props.item.shadowBlur=props.item.shadowBlur??12;props.item.shadowOffsetX=props.item.shadowOffsetX??0;props.item.shadowOffsetY=props.item.shadowOffsetY??8;props.item.shadowColor=props.item.shadowColor??'#0f172a'}emit('commit')}
function applyGradient(preset:GradientPreset){props.page.gradient=true;props.page.bg=preset.bg;props.page.bg2=preset.bg2;emit('commit')}
function selectPattern(pat:PagePattern){
 props.page.pattern=pat
 if(pat!=='none'){
  props.page.patternColor=props.page.patternColor||'#1e293b'
  props.page.patternOpacity=props.page.patternOpacity??0.12
  props.page.patternScale=props.page.patternScale??36
 }
 emit('commit')
}
function updatePatternScale(event:Event){
 const n=Number((event.target as HTMLInputElement).value)
 if(Number.isFinite(n)){
  props.page.patternScale=Math.round(Math.max(12,Math.min(160,n)))
  emit('commit')
 }
}
</script>
<template>
 <section class="inspector">
  <h3>{{ (selectionCount||0)>1 ? `${selectionCount} layers selected` : item ? (item.type==='text'?'Text properties':item.type==='image'?'Image properties':item.type==='sticker'?'Sticker properties':'Shape properties') : 'Page settings' }}</h3>
  <template v-if="item">
   <div v-if="(selectionCount||0)<=1" class="property-grid"><label>X position<input type="number" :value="Math.round(item.x)" @change="number('x',$event,-10000,10000)"></label><label>Y position<input type="number" :value="Math.round(item.y)" @change="number('y',$event,-10000,10000)"></label><label>Width<input type="number" min="1" :value="Math.round(item.w)" @change="number('w',$event,1,10000)"></label><label>Height<input type="number" min="1" :value="Math.round(item.h)" @change="number('h',$event,1,10000)"></label></div>
   <div v-if="(selectionCount||0)<=1" class="property-grid"><label>Rotation °<input type="number" :value="Math.round(item.rotation)" @change="number('rotation',$event,-360,360)"></label><label>Opacity {{ Math.round(item.opacity*100) }}%<input type="range" min="0" max="1" step="0.01" v-model.number="item.opacity" @change="emit('commit')"></label></div>
   <div v-if="(selectionCount||0)<=1" class="button-row" role="group" aria-label="Flip layer"><button class="button secondary compact" :class="{active:!!item.flipX}" @click="flip('flipX')" :aria-pressed="!!item.flipX" title="Flip horizontally">Flip H</button><button class="button secondary compact" :class="{active:!!item.flipY}" @click="flip('flipY')" :aria-pressed="!!item.flipY" title="Flip vertically">Flip V</button></div>
   <div class="align-bar" role="group" :aria-label="(selectionCount||0)>1?'Align selected layers':'Align to canvas'">
    <button class="icon-button" @click="emit('align','left')" aria-label="Align left" title="Align left"><AlignStartVertical :size="15"/></button>
    <button class="icon-button" @click="emit('align','center')" aria-label="Align center horizontally" title="Align center horizontally"><AlignCenterVertical :size="15"/></button>
    <button class="icon-button" @click="emit('align','right')" aria-label="Align right" title="Align right"><AlignEndVertical :size="15"/></button>
    <button class="icon-button" @click="emit('align','top')" aria-label="Align top" title="Align top"><AlignStartHorizontal :size="15"/></button>
    <button class="icon-button" @click="emit('align','middle')" aria-label="Align middle vertically" title="Align middle vertically"><AlignCenterHorizontal :size="15"/></button>
    <button class="icon-button" @click="emit('align','bottom')" aria-label="Align bottom" title="Align bottom"><AlignEndHorizontal :size="15"/></button>
   </div>
   <div v-if="(selectionCount||0)>=3" class="button-row"><button class="button secondary compact" @click="emit('distribute','horizontal')" title="Distribute horizontally"><AlignHorizontalSpaceBetween :size="15"/>Distribute H</button><button class="button secondary compact" @click="emit('distribute','vertical')" title="Distribute vertically"><AlignVerticalSpaceBetween :size="15"/>Distribute V</button></div>
   <p v-if="(selectionCount||0)>1" class="microcopy">Shift+click layers or canvas items to adjust selection. Arrow keys nudge 1 px (Shift + Arrow for 10 px).</p>
   <template v-if="item.type!=='image'">
    <label class="color-property">{{ item.type==='text'?'Text color':'Fill color' }}<input type="color" v-model="item.fill" @change="emit('commit')"><code>{{ item.fill }}</code></label>  <div v-if="!item.locked" class="button-row"><button class="button secondary compact" aria-label="Pick color from canvas" title="Pick a colour from the canvas (I)" @click="emit('eyedropper')"><Pipette :size="14"/>Pick color</button></div>
    <div v-if="contrast&&contrast.ratio" class="contrast-check" role="status" aria-live="polite"><span>Contrast {{ contrast.ratio }}:1 · {{ contrast.level==='fail'?'Below AA':'Passes AA' }}<template v-if="contrast.approximate"> (approximate)</template></span><button v-if="contrast.suggestion" type="button" class="seg-button" @click="fixContrast">Use {{ contrast.suggestion }}</button></div>
    <div class="swatch-row" role="group" aria-label="Color swatches"><button v-for="swatch in PALETTE_SWATCHES" :key="swatch" class="swatch-btn" :class="{active:item.fill.toLowerCase()===swatch.toLowerCase()}" :style="{background:swatch}" :aria-label="'Use color '+swatch" :title="swatch" @click="item.fill=swatch;emit('commit')"></button></div>
   </template>
   <label v-if="item.type==='rect'">Corner radius ({{ item.radius||0 }} px)<input type="number" :value="item.radius||0" @change="number('radius',$event,0,5000)"></label>
   <div v-if="item.type==='rect'||item.type==='ellipse'" class="property-grid"><label>Outline width<input type="number" aria-label="Outline width" min="0" max="40" :value="item.strokeWidth??0" @change="number('strokeWidth',$event,0,40)"></label><label class="color-property">Outline color<input type="color" aria-label="Outline color" :value="item.strokeColor||'#0f172a'" @input="item.strokeColor=($event.target as HTMLInputElement).value" @change="emit('commit')"></label></div>
   <template v-if="item.type==='image'">
    <div class="button-row"><button type="button" class="button secondary compact" data-testid="crop-image-btn" @click="emit('cropImage')"><Crop :size="14"/>Crop image</button><button v-if="hasCrop" type="button" class="button secondary compact" @click="resetCrop">Reset crop</button></div>
    <p class="microcopy">Crop keeps the full image non-destructively so you can adjust it anytime.</p>
   </template>
   <template v-if="item.type==='text'">
    <div v-if="clipped" class="clip-warning" role="status" aria-live="polite" data-testid="clipped-text-warning">
     <span class="clip-warning-title"><AlertTriangle :size="14"/> Text will be clipped</span>
     <p>This text overflows its box and will be cut off when exported.</p>
     <div class="button-row"><button type="button" class="seg-button" @click="fitClippedText">Shrink to fit</button><button type="button" class="seg-button" @click="expandTextBox">Expand box</button></div>
    </div>
    <label>Content<textarea v-model="item.text" maxlength="10000" rows="5" @change="emit('commit')" aria-label="Text content"></textarea></label>
    <label>Font family<select v-model="item.font" @change="emit('commit')" aria-label="Font family"><option v-for="f in CURATED_FONTS" :key="f.id" :value="f.id" :style="{fontFamily:f.id}">{{ f.label }} — {{ f.category }}</option></select></label>
    <div class="property-grid"><label>Font size<input type="number" :value="item.size" @change="number('size',$event,8,500)"></label><label>Weight<select v-model.number="item.weight" @change="emit('commit')"><option :value="400">Regular</option><option :value="700">Bold</option></select></label></div>
    <div class="property-grid"><label>Letter spacing<input type="number" step="0.5" :value="item.letterSpacing??0" @change="number('letterSpacing',$event,-20,100)"></label><label>Line height<input type="number" step="0.05" :value="item.lineHeight??1.2" @change="number('lineHeight',$event,0.6,4)"></label></div>
    <div class="property-group">
     <span class="field-label">Text alignment</span>
     <div class="segmented-bar" role="group" aria-label="Text alignment">
      <button class="icon-button" :class="{active:item.align==='left'}" @click="item.align='left';emit('commit')" aria-label="Align text left" title="Align left"><AlignLeft :size="15"/></button>
      <button class="icon-button" :class="{active:item.align==='center'}" @click="item.align='center';emit('commit')" aria-label="Align text center" title="Align center"><AlignCenter :size="15"/></button>
      <button class="icon-button" :class="{active:item.align==='right'}" @click="item.align='right';emit('commit')" aria-label="Align text right" title="Align right"><AlignRight :size="15"/></button>
     </div>
    </div>
    <div class="property-group">
     <span class="field-label">Text case</span>
     <div class="segmented-bar four" role="group" aria-label="Text transform">
      <button class="seg-button" :class="{active:!item.textTransform||item.textTransform==='none'}" @click="item.textTransform='none';emit('commit')" title="Normal case">As typed</button>
      <button class="seg-button" :class="{active:item.textTransform==='uppercase'}" @click="item.textTransform='uppercase';emit('commit')" title="Uppercase">AA</button>
      <button class="seg-button" :class="{active:item.textTransform==='lowercase'}" @click="item.textTransform='lowercase';emit('commit')" title="Lowercase">aa</button>
      <button class="seg-button" :class="{active:item.textTransform==='capitalize'}" @click="item.textTransform='capitalize';emit('commit')" title="Capitalize words">Aa</button>
     </div>
    </div>
    <label class="check-label"><input type="checkbox" aria-label="Shrink text to fit box" :checked="!!item.fitText" @change="item.fitText=($event.target as HTMLInputElement).checked;emit('commit')"> Shrink text to fit box</label>
    <p class="microcopy">Double-click text on the canvas to edit directly. Headlines wrap to the box width; Enter creates a new line.</p>
   </template>
   <label class="check-label"><input type="checkbox" :checked="!!item.shadow" @change="toggleShadow">Drop shadow</label>
   <template v-if="item.shadow">
    <div class="property-grid"><label>Shadow blur<input type="number" min="0" max="100" :value="item.shadowBlur??12" @change="number('shadowBlur',$event,0,100)"></label><label class="color-property">Shadow color<input type="color" :value="item.shadowColor||'#0f172a'" @input="item.shadowColor=($event.target as HTMLInputElement).value" @change="emit('commit')"></label></div>
    <div class="property-grid"><label>Offset X<input type="number" min="-100" max="100" :value="item.shadowOffsetX??0" @change="number('shadowOffsetX',$event,-100,100)"></label><label>Offset Y<input type="number" min="-100" max="100" :value="item.shadowOffsetY??8" @change="number('shadowOffsetY',$event,-100,100)"></label></div>
   </template>
   <div class="button-row style-actions"><button type="button" class="button secondary compact" title="Copy style (Ctrl/⌘ Alt C)" @click="emit('copyStyle')"><Paintbrush :size="15"/>Copy style</button><button type="button" class="button secondary compact" :disabled="!canPasteStyle" :title="canPasteStyle?'Paste style (Ctrl/⌘ Alt V)':'Copy a layer style first'" @click="emit('pasteStyle')"><ClipboardPaste :size="15"/>Paste style</button></div>
   <div class="button-row inspector-actions"><button v-if="item" class="button secondary" :aria-pressed="!!item.locked" @click="toggleLock"><component :is="item.locked?Lock:LockOpen" :size="15"/>{{item.locked?'Unlock':'Lock'}}</button><button class="button secondary" @click="emit('duplicate')"><Copy :size="15"/>Duplicate</button><button class="button danger" @click="emit('remove')"><Trash2 :size="15"/>Delete</button></div>
  </template>
  <template v-else>
   <p class="microcopy">Select an element on the canvas or in Layers to customize it.</p>
   <div class="property-group theme-section">
    <div class="theme-header">
     <span class="field-label">Color themes</span>
     <label v-if="design.pages.length>1" class="theme-scope-toggle"><input type="checkbox" aria-label="Apply theme to all pages" v-model="themeAllPages"> All pages</label>
    </div>
    <div class="theme-grid" role="group" aria-label="Color themes">
     <button v-for="th in COLOR_THEMES" :key="th.id" type="button" class="theme-card" :class="{active:!page.gradient&&page.bg.toLowerCase()===th.bg.toLowerCase()}" :aria-label="'Apply '+th.label+' theme'" :title="th.label" @click="selectTheme(th)">
      <span class="theme-dots" aria-hidden="true">
       <i :style="{background:th.bg}"></i>
       <i :style="{background:th.surface}"></i>
       <i :style="{background:th.accent}"></i>
       <i :style="{background:th.ink}"></i>
      </span>
      <span class="theme-name">{{ th.label }}</span>
     </button>
    </div>
   </div>
   <label>Canvas preset<select :value="activePreset" @change="applyPreset" aria-label="Canvas preset"><option v-for="p in CANVAS_PRESETS" :key="p.id" :value="p.id">{{ p.label }} — {{ p.width }}×{{ p.height }}</option><option value="custom">Custom ({{ design.width }}×{{ design.height }})</option></select></label>
   <div class="property-grid"><label>Canvas width<input type="number" :value="design.width" @change="dimension('width',$event)"></label><label>Canvas height<input type="number" :value="design.height" @change="dimension('height',$event)"></label></div>
   <label class="check-label"><input type="checkbox" v-model="smartResize">Smart resize (scale &amp; center)</label>
   <p class="microcopy">Dimensions are in pixels. Smart resize scales and centers existing elements to fit the new frame.</p>
   <label class="color-property">Background<input type="color" v-model="page.bg" @change="emit('commit')"><code>{{ page.bg }}</code></label>
   <div class="swatch-row" role="group" aria-label="Background swatches"><button v-for="swatch in PALETTE_SWATCHES" :key="'bg-'+swatch" class="swatch-btn" :class="{active:page.bg.toLowerCase()===swatch.toLowerCase()}" :style="{background:swatch}" :aria-label="'Use background '+swatch" :title="swatch" @click="page.bg=swatch;emit('commit')"></button></div>
   <label class="check-label"><input type="checkbox" v-model="page.gradient" @change="page.bg2=page.bg2||'#ffffff';emit('commit')">Gradient background</label><label v-if="page.gradient" class="color-property">Second color<input type="color" :value="page.bg2||'#ffffff'" @input="page.bg2=($event.target as HTMLInputElement).value" @change="emit('commit')"></label>
   <div class="property-group">
    <span class="field-label">Gradient presets</span>
    <div class="swatch-row gradient-presets" role="group" aria-label="Gradient presets"><button v-for="gp in GRADIENT_PRESETS" :key="gp.id" class="swatch-btn" :class="{active:page.gradient&&page.bg.toLowerCase()===gp.bg.toLowerCase()&&(page.bg2||'').toLowerCase()===gp.bg2.toLowerCase()}" :style="{background:`linear-gradient(135deg, ${gp.bg}, ${gp.bg2})`}" :aria-label="'Use gradient '+gp.label" :title="gp.label" @click="applyGradient(gp)"></button></div>
   </div>
   <div class="property-group">
    <span class="field-label">Background pattern</span>
    <div class="pattern-grid" role="group" aria-label="Background pattern">
     <button v-for="pt in PAGE_PATTERNS" :key="pt.id" type="button" class="seg-button pattern-btn" :class="{active:(page.pattern||'none')===pt.id}" :aria-label="'Pattern '+pt.label" @click="selectPattern(pt.id)">{{ pt.label }}</button>
    </div>
   </div>
   <template v-if="page.pattern&&page.pattern!=='none'">
    <label class="color-property">Pattern color<input type="color" aria-label="Pattern color" :value="page.patternColor||'#1e293b'" @input="page.patternColor=($event.target as HTMLInputElement).value" @change="emit('commit')"><code>{{ page.patternColor||'#1e293b' }}</code></label>
    <div class="property-grid">
     <label>Pattern opacity {{ Math.round((page.patternOpacity??0.12)*100) }}%<input type="range" aria-label="Pattern opacity" min="0.02" max="1" step="0.02" :value="page.patternOpacity??0.12" @input="page.patternOpacity=Number(($event.target as HTMLInputElement).value)" @change="emit('commit')"></label>
     <label>Pattern spacing<input type="number" aria-label="Pattern spacing" min="12" max="160" :value="page.patternScale??36" @change="updatePatternScale"></label>
    </div>
    <label class="checkbox-property"><input type="checkbox" aria-label="Include pattern in exports" :checked="!!page.patternExport" @change="page.patternExport=($event.target as HTMLInputElement).checked;emit('commit')"> Include pattern in exports</label>
   </template>
  </template>
 </section>
</template>
