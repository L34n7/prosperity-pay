/** Marcações visuais temporárias, mantidas somente na memória da página.
 * Cria sempre um novo Set para que o React reflita a seleção sem afetar o banco.
 */
export function toggleHighlightedAccount(current:ReadonlySet<string>,id:string):Set<string>{
 const next=new Set(current);
 if(next.has(id))next.delete(id);
 else next.add(id);
 return next;
}
