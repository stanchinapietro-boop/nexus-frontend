export type CardPlacement={id:string;wide:boolean;visible:boolean};
export type CardLayouts=Record<string,CardPlacement[]>;
const key=/^[a-z][a-z0-9-]{0,39}$/;
export function decodeCards(input:unknown):CardLayouts {
  const out:CardLayouts={};
  if(!input || typeof input!=="object" || Array.isArray(input))return out;
  for(const [name,cards] of Object.entries(input).slice(0,32)){
    if(!key.test(name)||name==="constructor"||!Array.isArray(cards)||cards.length>32)continue;
    if(cards.every(c=>c && typeof c.id==="string" && key.test(c.id) && typeof c.wide==="boolean" && typeof c.visible==="boolean")
      && new Set(cards.map(c=>c.id)).size===cards.length)out[name]=cards.map(({id,wide,visible})=>({id,wide,visible}));
  }
  return out;
}
