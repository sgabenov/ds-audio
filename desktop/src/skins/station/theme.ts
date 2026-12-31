import type {Skin} from "../../skins";

const stationSchemes:Skin["schemes"] = [
 {id:"turquoise",name:"Turquoise",bar:["#00c8b6","#087c78"],
  light:["#ffffff","#ffffff","#ffffff","#e1e9ef","#384755","#63727f","#007f77","#e8f8f6","#ffffff"],
  dark:["#152025","#1c292f","#18252b","#304149","#edf6f6","#a8bcc2","#5ee1ce","#233e41","#102f2e"]},
 {id:"ocean",name:"Ocean",bar:["#257ed1","#225c98"],
  light:["#ffffff","#ffffff","#f3f8ff","#dbe5f1","#304660","#5b7086","#1566ac","#e1efff","#ffffff"],
  dark:["#131e2c","#1a293c","#182438","#31445c","#eaf3ff","#a3b8d2","#8dc6ff","#233e5d","#102036"]},
 {id:"jade",name:"Jade",bar:["#149462","#17674f"],
  light:["#ffffff","#ffffff","#f3f9f5","#dae8df","#304939","#5b7466","#16744a","#dcf3e7","#ffffff"],
  dark:["#12231d","#192f27","#162921","#324b40","#ebf6f1","#a4beaf","#81ddb0","#234536","#0c291c"]},
];

export const station:Skin={key:"station",id:"station",name:"Audio Station",radius:4,schemes:stationSchemes,headings:{light:"#2d343b"}};
