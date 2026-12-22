export const categories=[
 {type:'dress',name_en:'Wedding Dresses',name_ar:'فساتين الزفاف',default_prep_days:5,default_cleaning_days:5,inherit_prep:false,inherit_cleaning:false},
 {type:'dress',name_en:'Formal Dresses',name_ar:'فساتين السهرة',default_prep_days:3,default_cleaning_days:3,inherit_prep:false,inherit_cleaning:false},
 {type:'flower',name_en:'Flowers',name_ar:'الزهور',inherit_prep:true,inherit_cleaning:true},
 {type:'accessory',name_en:'Other Accessories',name_ar:'إكسسوارات أخرى',inherit_prep:true,inherit_cleaning:true},
];
const groups=[
 {category:0,count:100,start:10001,en:'Wedding Dress',ar:'فستان زفاف',rent:10000,sale:25000,cancel:2500,damage:2500},
 {category:1,count:100,start:20001,en:'Formal Dress',ar:'فستان سهرة',rent:3000,sale:5000,cancel:500,damage:500},
 {category:2,count:50,start:30001,en:'Flowers',ar:'زهور',rent:250,sale:1000,cancel:null,damage:100},
 {category:3,count:50,start:40001,en:'Bag',ar:'حقيبة',rent:250,sale:1000,cancel:null,damage:100},
 {category:3,count:50,start:41001,en:'Fan',ar:'مروحة يدوية',rent:250,sale:1000,cancel:null,damage:100},
];
export const items=groups.flatMap(g=>Array.from({length:g.count},(_,i)=>({category_index:g.category,code:String(g.start+i),name_en:`${g.en} ${g.start+i}`,name_ar:`${g.ar} ${g.start+i}`,rental_basis:'booking',rental_price:g.rent*100,sale_price:g.sale*100,cancellation_fee:g.cancel===null?null:g.cancel*100,damage_fee:g.damage*100,condition:'',size:'',color:'',shelf_location:''})));
