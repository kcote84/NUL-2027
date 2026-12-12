// Les douze premiers forment quatre trios, ensuite viennent les trois duos et le gardien.
export const colors = ['Blancs','Noirs']
const lists = [
  [
    ["Alexandre",36,"310",0],
    ["Louis-Charles",15,"100",3],
    ["Jonathan",79,"224",3],
    ["Dave",63,"121",3],
    ["Pierre-Luc",13,"411",1],
    ["Jérôme",21,"130",1],
    ["Jérémie",44,"400",0],
    ["Franco",17,"131",3],
    ["Félix-Olivier",17,"320",2],
    ["Jonathan",2,"401",2],
    ["Sébastien",19,"143",1],
    ["Alexis",0,"004",2],
    ["Jimmy",12,"210",0],
    ["Philippe",20,"134",0],
    ["Simon",76,"021",4],
    ["Hugo",22,"132",0],
    ["Mathieu",64,"234",3],
    ["Jacob",53,"200",1],
    ["Olivier",31,"133",3]
  ],
  [
    ["Félix",21,"221",0],
    ["François",99,"141",2],
    ["Fabrice",11,"000",1],
    ["Benjamin",22,"114",0],
    ["Jean-Philippe",88,"401",3],
    ["Martin",86,"231",1],
    ["Michael",16,"014",2],
    ["Simon",27,"334",0],
    ["Tommy",19,"032",2],
    ["Félix-Olivier",93,"201",0],
    ["Vincent",51,"314",2],
    ["Max",32,"010",3],
    ["Daniel",71,"133",2],
    ["Mathieu",86,"222",0],
    ["Mathieu",6,"112",2],
    ["Julien",19,"220",3],
    ["Dave",4,"441",3],
    ["Julien",8,"311",3],
    ["Keven",18,"122",1]
  ]
]

// Profils de jeu discrétisés. Les feuilles de match restent en dehors du projet.
const motion = 'drrgxr8gre4abn48gpbaf97vbabavw8gn8gn6dr6165zc5ms6du8gk5ohe49drmbn3c1k9ke97pbp1e4c8v3dd697q8v36dv6168gm6ds5zc37k5mn'
export const squads = lists.map((group,side) => group.map(([name,no,look,tone],slot)=>{
  const id = side*19+slot
  const code = parseInt(motion.slice(id*3,id*3+3),36)
  const glide = (code % 64) / 63
  const curve = n => Math.floor(code / 64 / 7**n) % 7 / 6
  return Object.freeze({
    id,side,slot,name,no,look,tone,goalie:slot===18,
    stride:163+glide*78, drive:5.6+glide*4.5, release:620+curve(2)*265,
    scatter:0.128-curve(2)*0.108, feed:468+curve(1)*217,
    drift:0.145-curve(1)*0.125, touch:18+curve(0)*6,
    slide:156+curve(0)*45
  })
}))
