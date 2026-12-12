// Pure demo orchestration; no wallet or provider access.
export const roles = ['merchant','customer','relayer'];
export const owner = {issue:'merchant',fund:'customer',settle:'relayer',withdraw:'merchant'};
export const order = ['issue','fund','settle','withdraw'];
export const setup = ['settings','test-asset','merchant'];
export function nextAction(state) {
  if (state.pending) return {kind:'reconcile'};
  const preparation = setup.find(x=>!state[x === 'test-asset' ? 'asset' : x === 'merchant' ? 'account' : 'settings']);
  if (preparation) return {kind:'prepare',action:preparation};
  if (!state.role) return {kind:'choose'};
  const action = order[state.step];
  if (!action) return {kind:'complete'};
  return {kind:owner[action]===state.role?'human':'auto',action,actor:owner[action]};
}
export function choose(state,role,maxRuns=3) {
  if (!roles.includes(role)) throw new Error('Unknown demo role');
  const n=nextAction(state);
  if (!['choose','complete'].includes(n.kind)) throw new Error('Finish or reconcile the current journey');
  if ((state.runs??0)>=maxRuns) throw new Error('Demo budget reached');
  return {...state,role,step:0,runs:(state.runs??0)+1,intent:undefined,lot:undefined,lotTx:undefined,phase:undefined};
}
export function advance(state,action) {
  if (order[state.step]!==action || !state.role) throw new Error('Unexpected transition');
  return {...state,step:state.step+1};
}
