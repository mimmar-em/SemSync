export const names=['University Core','SEPS Core','CSE Major Core','Capstone Design','Major Electives','Open Elective','Internship']
export const targets=[34,38,42,4,9,3,0]
const raw=`#Languages
ENG102 Introduction to Composition
ENG103 Intermediate Composition
ENG111 Public Speaking
BEN205 Bangla Language
#Humanities
PHI104 Introduction to Ethics
HIS102 Introduction to World Civilization
HIS103 Emergence of Bangladesh
#Economics · Choose one
ECO101 Introduction to Microeconomics
ECO104 Introduction to Macroeconomics
#Politics · Choose one
POL101 Introduction to Political Science
POL104 Introduction to Governance
#Social sciences · Choose one
SOC101 Introduction to Sociology
ANT101 Introduction to Anthropology
ENV203 Introduction to Bangladesh Geography
GEO205 Introduction to Bangladesh Geography
#Science
BIO103 Biology with Lab
@Mathematics
MAT116 Pre-Calculus
MAT120 Calculus I
MAT125 Linear Algebra
MAT130 Calculus II
MAT250 Calculus III
MAT350 Engineering Mathematics
MAT361 Probability and Statistics
#Sciences
PHY107 Physics I with Lab
PHY108 Physics II with Lab
CHE101 Chemistry I with Lab
#Engineering and programming
EEE452 Engineering Economics
CEE110 Engineering Drawing (EEE 154)
CSE115 Programming Language I
CSE115L Programming Language I Lab
@Core courses and labs
CSE173 Discrete Mathematics
CSE215 Programming Language II
CSE215L Programming Language II Lab
CSE225 Data Structures and Algorithms
CSE225L Data Structures and Algorithms Lab
CSE231 Digital Logic Design
CSE231L Digital Logic Design Lab
EEE141 Electrical Circuits I
EEE141L Electrical Circuits I Lab
EEE111 Analog Electronics I
EEE111L Analog Electronics I Lab
CSE311 Database Systems
CSE311L Database Systems Lab
CSE323 Operating Systems Design
CSE327 Software Engineering
CSE331 Microprocessor Interfacing and Embedded Systems
CSE331L Microprocessor Interfacing and Embedded Systems Lab
CSE332 Computer Organization and Architecture
CSE373 Design and Analysis of Algorithms
CSE425 Concepts of Programming Language
@Design projects
CSE299 Junior Design Project I
CSE499A Senior Design Project I
CSE499B Senior Design Project II
@Algorithms and Computation
CSE401 Advanced Programming Techniques
CSE417 Numerical Methods
CSE418 Computer Graphics
CSE426 Compiler Constructions
CSE473 Theory of Computation
CSE491 Special Topics
#Software Engineering
CSE427 Software Quality Assurance & Testing
CSE428 Software Process Management
CSE429 Software System Architecture
CSE492 Special Topics
#Networks
CSE422 Modelling and Simulation
CSE438 Data Communication & Network
CSE482 Internet and Web Technology
CSE485 Digital Signal Processing
CSE486 Mobile and Wireless Application Development
CSE493 Special Topics
#Computer Architecture and VLSI
CSE433 Advanced Architecture
CSE435 Introduction to VLSI Design
CSE413 Verilog HDL: Modelling, Simulation, and Synthesis
CSE414 Advanced Chip Design Methodology and Optimization using HDL
CSE415 VLSI Chip Testing
CSE494 Special Topics
#Artificial Intelligence
CSE440 Artificial Intelligence
CSE445 Machine Learning
CSE465 Pattern Recognition and Neural Network
CSE467 Digital Image Processing
CSE470 Theory of Fuzzy Systems
CSE419 Data Mining
#Bioinformatics
CSE446 Introductions to Bioinformatics
CSE447 Molecular Biology
CSE448 Genome Sequence & Analysis
CSE449 Structural Bioinformatics
CSE442 Micro Array Bioinformatics
CSE496 Special Topics
@Any discipline · Choose a distinct course
OPEN Open elective
@Work experience
CSE498 Internship or Co-op (8–12 weeks)`
const credits:Record<string,number>={BIO103:4,PHY107:4,PHY108:4,CHE101:4,MAT116:0,CEE110:1,CSE115L:1,CSE215L:1,EEE141L:1,EEE111L:1,CSE225L:0,CSE231L:0,CSE311L:0,CSE331L:0,CSE299:1,CSE499A:1.5,CSE499B:1.5,CSE498:0}
const pre:Record<string,string>={ENG103:'ENG102',ENG111:'ENG103',MAT120:'MAT116',MAT125:'MAT116',MAT130:'MAT120',MAT250:'MAT130',MAT350:'MAT250',MAT361:'MAT250',PHY107:'MAT120',PHY108:'MAT130 PHY107',CHE101:'MAT350',CSE173:'CSE115 CSE115L',CSE215:'CSE173',CSE225:'CSE215',CSE231:'CSE173',EEE141:'PHY107 MAT120',EEE111:'EEE141',CSE311:'CSE225',CSE323:'CSE332',CSE327:'CSE311',CSE331:'CSE323',CSE332:'CSE231',CSE373:'CSE225 MAT361',CSE425:'CSE327',CSE299:'60',CSE498:'80',CSE499A:'100 core',CSE499B:'CSE499A',CSE417:'CSE225 MAT125 MAT240',CSE418:'CSE225 CSE332',CSE426:'CSE332',CSE473:'CSE173 CSE225',CSE411:'CSE311',CSE427:'CSE327',CSE428:'CSE327',CSE429:'CSE327',CSE438:'CSE215',CSE482:'CSE338',CSE433:'CSE331',CSE435:'EEE111 CSE231',CSE413:'CSE231',CSE414:'CSE413',CSE440:'CSE225 MAT361',CSE445:'CSE348',CSE465:'CSE373'}
const notes:Record<string,string>={ENG103:'or waiver',MAT125:'or placement',PHY107:'HSC or A-level physics',CSE427:'or consent',CSE440:'or consent',CSE445:'or consent',CSE415:'Check with NSU',CSE442:'Check with NSU',BEN205:'Check with NSU',HIS103:'Check with NSU',OPEN:'Verify eligibility'}
let cat=0,group=''
export const courses=raw.split('\n').flatMap(line=>{
 if(/^[@#]/.test(line)){if(line[0]==='@')cat++;group=line.slice(1);return []}
 const [id,...rest]=line.split(' ')
 return [{id,title:rest.join(' '),cat,group,cr:credits[id]??3,requires:(pre[id.replace(/L$/,'')]||'').split(' ').filter(Boolean),note:notes[id]}]
})
export type Data=Record<string,string>
export function totals(d:Data,include=false){
 return names.map((_,i)=>{
 const chosen=courses.filter(c=>c.cat===i&&(d[c.id]==='done'||include&&d[c.id]==='active'))
 const groups=new Set(chosen.map(c=>c.group))
 if(i===4)return 3*Math.min(chosen.length,groups.size<chosen.length?3:2)
 return chosen.reduce((n,c)=>n+(c.group.includes('Choose one')&&chosen.find(x=>x.group===c.group)!==c?0:c.cr),0)
 })
}
