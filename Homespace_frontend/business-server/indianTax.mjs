// Domestic companies opting for 115BAA. Ordinary-rate taxable income only, AY 2026–27.
export function companyTax(value){
  if(!/^\d{1,12}(\.\d{1,2})?$/.test(value))return null;
  const taxable=Math.floor((Number(value)+5)/10)*10;
  // Work in millionths of a rupee until rounding the final liability.
  const base=BigInt(taxable)*220000n;
  const surcharge=base/10n;
  const cess=(base+surcharge)/25n;
  const paise=n=>Number((n+5000n)/10000n);
  return {taxable:taxable*100,base:paise(base),surcharge:paise(surcharge),cess:paise(cess),
    total:Number((base+surcharge+cess+5000000n)/10000000n)*1000};
}
export function invoiceTax(amount,rate,scope){
  const bps=BigInt(Math.round(rate*100));
  const divisor=scope==="local"?20000n:10000n;
  const part=Number((BigInt(amount)*bps+divisor/2n)/divisor);
  return scope==="local"?part*2:part;
}

export function propertyTds(price,stamp){
  if(![price,stamp].every(v=>/^\d{1,12}(\.\d{1,2})?$/.test(v)&&Number(v)>0))return null;
  const base=Math.max(Math.round(Number(price)*100),Math.round(Number(stamp)*100));
  return base<500000000?0:Math.round(base/100);
}
