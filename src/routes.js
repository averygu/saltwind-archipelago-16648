// The tide is a four-day cycle. Each lane has one main bearing.
function createRoutes(world) {
  const tideAt = day => (day - 1) % world.tides.length;
  const closed = (port, day) => day % 4 === world.ports[port].rest;
  function plan(state, destination) {
    const {port, day, fuel} = state;
    const lane = world.lanes.find(([a,b]) => (a===port && b===destination) || (a===destination && b===port));
    if (!lane) return null;
    const direction=(lane[2]+(lane[0]===port ? 0 : 2))%4;
    const difference=(direction-tideAt(day)+4)%4;
    const bias=difference===0 ? -1 : difference===2 ? 1 : 0;
    const days=lane[3]+Math.max(0,bias);
    const cost=lane[3]+1+bias;
    const arrival=day+days;
    const reason=arrival>world.days ? '抵达时已超过十日' : fuel<cost ? '请先补足航行物资' : '';
    return {from:port,to:destination,day,days,arrival,cost,reason,
      effect:['顺潮','平潮','逆潮'][bias+1],shut:closed(destination,arrival)};
  }
  return {plan,closed,tideAt};
}
if(typeof module!=='undefined')module.exports=createRoutes;
