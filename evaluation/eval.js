// Evaluates the matcher on evaluation/labeled_set.json. "Accepted" = ranked in the "best matches" list.
const fs=require("fs"),E=require("../extension/engine.js");
const rows=require("./labeled_set.json");let TP=0,FP=0,FN=0,TN=0;const wrong=[];
for(const r of rows){const out=E.rank(r.query,[{title:r.title,text:r.text,price:r.price,store:"eval"}]);
 const acc=out.match.length===1;
 if(acc&&r.expected_match)TP++;else if(acc)(FP++,wrong.push(["FALSE POSITIVE",r]));
 else if(r.expected_match)(FN++,wrong.push(["MISSED (sent to verify or rejected)",r]));else TN++}
const t0=performance.now();for(let i=0;i<1000;i++)for(const r of rows)E.rank(r.query,[{title:r.title,text:r.text,price:r.price}]);
const ms=(performance.now()-t0)/1000/rows.length;
const f=x=>(x*100).toFixed(1)+"%",P=TP+FP?TP/(TP+FP):0,Rc=TP+FN?TP/(TP+FN):0,FPR=FP+TN?FP/(FP+TN):0;
const rep=`# Evaluation report (labeled set: ${rows.length} rows)

| Metric | Result |
|---|---|
| True positives / false positives | ${TP} / ${FP} |
| False negatives / true negatives | ${FN} / ${TN} |
| Precision | ${f(P)} |
| Recall | ${f(Rc)} |
| False-positive rate | ${f(FPR)} |
| Average lookup time per listing | ${ms.toFixed(4)} ms (target: under 50 ms) |

Cases the system did not accept although they were true matches, and any false positives:
${wrong.map(([k,r])=>`- ${k}: "${r.title}" (${r.category})`).join("\n")||"- none"}

Notes: the set is small and hand-labeled by the team, so these numbers describe this set only and are not a guarantee for real-world use.
`;
fs.writeFileSync(__dirname+"/EVALUATION.md",rep);console.log(rep);process.exit(FP?1:0)
