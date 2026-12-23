import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

const css=readFileSync(new URL('../styles.css',import.meta.url),'utf8');
const palettes={
  dark: css.match(/:root\{([^}]+)\}/)?.[1],
  light: css.match(/:root\[data-theme=light\]\{([^}]+)\}/)?.[1]
};
function luminance(hex){
  let h=hex.slice(1);
  if(h.length===3)h=[...h].map(x=>x+x).join('');
  const channels=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255)
    .map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4);
  return channels.reduce((sum,x,i)=>sum+x*[0.2126,0.7152,0.0722][i],0);
}
const pairs=[['text','bg'],['text','panel'],['text','surface'],
 ['muted','bg'],['muted','panel'],['muted','surface'],
 ['accent','panel'],['accent','surface'],['accent-ink','accent']];
for(const [theme,decl] of Object.entries(palettes)){
  const colors=Object.fromEntries([...decl.matchAll(/--([\w-]+):(#[\da-f]+)/gi)].map(m=>[m[1],m[2]]));
  for(const [fg,bg] of pairs){
    test(`G09 ${theme} ${fg}/${bg} >= 4.5:1`,()=>{
      const [lo,hi]=[luminance(colors[fg]),luminance(colors[bg])].sort((a,b)=>a-b);
      const ratio=(hi+0.05)/(lo+0.05);
      assert.ok(ratio>=4.5,`Contraste ${ratio.toFixed(3)}:1`);
    });
  }
}
