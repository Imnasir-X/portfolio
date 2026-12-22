import {toTaka} from 'bangla-kit';
const s=new Set(['নাসির','খান','ন','শূন্য']);
for(let i=0;i<100;i++)for(const m of [1,100,1e3,1e5,1e7])toTaka(i*m).split(' ').forEach(w=>s.add(w));
for(const w of 'আরও ঋণাত্মক পয়সা কথা হোক ০ ১ ২ ৩ ৪ ৫ ৬ ৭ ৮ ৯ ক খ গ ঘ ৳ জমা আমি খবর'.split(' '))s.add(w);
console.log(JSON.stringify([...s]));
