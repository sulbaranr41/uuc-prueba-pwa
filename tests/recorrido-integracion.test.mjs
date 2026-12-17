import test from 'node:test';
import assert from 'node:assert/strict';
import { ejecutarRecorridoSimuladoUUC as ejecutar } from '../recorrido-integracion-simulado.mjs';

const cuenta = (cambios = {}) => ({
  uid: 'uid-simulado', estado: 'APROBADO',
  rol: 'ESTANDAR', premiumVigente: false, ...cambios
});
function escenario({visibilidad='ESTANDAR',registro=cuenta(),
  identidad={verificada:true,uid:'uid-simulado'},falloIdentidad=false,
  falloRegistro=false,tokenFicticio='ficticio-no-real'}={}) {
  const llamadas=[];
  return {
    llamadas,
    opciones:{
      visibilidad,tokenFicticio,
      verificarIdToken: async token => {
        llamadas.push('identidad');
        assert.equal(token,'ficticio-no-real');
        if(falloIdentidad) throw Error('secreto del adaptador');
        return identidad;
      },
      consultarMiembroPorUid: async uid => {
        llamadas.push('membresia');
        assert.equal(uid,'uid-simulado');
        if(falloRegistro) throw Error('detalle privado');
        return registro;
      }
    }
  };
}

const casos=[
 ['estándar ve estándar',{},true],
 ['estándar no ve premium',{visibilidad:'PREMIUM'},false],
 ['premium vigente ve premium',{visibilidad:'PREMIUM',registro:cuenta({rol:'PREMIUM',premiumVigente:true})},true],
 ['premium vencido no ve premium',{visibilidad:'PREMIUM',registro:cuenta({rol:'PREMIUM',premiumVigente:false})},false],
 ['premium no administra',{visibilidad:'ADMINISTRADOR',registro:cuenta({rol:'PREMIUM',premiumVigente:true})},false],
 ['admin ve premium',{visibilidad:'PREMIUM',registro:cuenta({rol:'ADMINISTRADOR'})},true],
 ['admin usa ruta administrativa',{visibilidad:'ADMINISTRADOR',registro:cuenta({rol:'ADMINISTRADOR'})},true],
 ['revocado se bloquea',{registro:cuenta({estado:'REVOCADO'})},false],
 ['pendiente se bloquea',{registro:cuenta({estado:'PENDIENTE'})},false],
 ['rechazado se bloquea',{registro:cuenta({estado:'RECHAZADO'})},false],
 ['membresía ajena se bloquea',{registro:cuenta({uid:'otro'})},false],
 ['sin membresía se bloquea',{registro:null},false],
 ['identidad no verificada se bloquea',{identidad:{verificada:false,uid:'uid-simulado'}},false],
 ['fallo Firebase simulado se bloquea',{falloIdentidad:true},false],
 ['fallo de consulta se bloquea',{falloRegistro:true},false]
];
for(const [nombre,config,esperado] of casos){
 test(nombre,async()=>{
  const {opciones,llamadas}=escenario(config);
  const r=await ejecutar(opciones);
  assert.equal(r.verificacion.valido,true);
  assert.equal(r.verificacion.autorizado,esperado);
  assert.equal(r.respuesta.estado,esperado?'AUTORIZADO':'DENEGADO');
  assert.equal(r.contenidoPrivadoEntregado,false);
  assert.equal(r.pagosEjecutados,false);
  assert.equal(r.respuesta.accesoPrivado,false);
  assert.equal(r.respuesta.pagosHabilitados,false);
  assert.deepEqual(Object.keys(r.respuesta).sort(),
   ['protocolo','estado','codigo','accesoPrivado','pagosHabilitados'].sort());
  assert.equal(llamadas[0],'identidad');
  assert.ok(Object.isFrozen(r));
 });
}
test('ruta desconocida no llega a verificar identidad',async()=>{
 const {opciones,llamadas}=escenario({visibilidad:'PAGOS'});
 const r=await ejecutar(opciones);
 assert.equal(r.verificacion.autorizado,false);
 assert.deepEqual(llamadas,[]);
});
test('sin token nunca consulta identidad',async()=>{
 const {opciones,llamadas}=escenario();
 opciones.tokenFicticio='';
 const r=await ejecutar(opciones);
 assert.equal(r.verificacion.autorizado,false);
 assert.deepEqual(llamadas,[]);
});
test('no utiliza rol proporcionado por el dispositivo',async()=>{
 const {opciones}=escenario();
 opciones.rol='ADMINISTRADOR';
 opciones.uid='uid-simulado';
 const r=await ejecutar({...opciones,visibilidad:'PREMIUM'});
 assert.equal(r.verificacion.autorizado,false);
});
test('aplica revocación entre dos solicitudes',async()=>{
 let registro=cuenta();
 const cfg=escenario();
 cfg.opciones.consultarMiembroPorUid=async()=>registro;
 assert.equal((await ejecutar(cfg.opciones)).verificacion.autorizado,true);
 registro=cuenta({estado:'REVOCADO'});
 assert.equal((await ejecutar(cfg.opciones)).verificacion.autorizado,false);
});
test('aplica degradación de Premium entre solicitudes',async()=>{
 let registro=cuenta({rol:'PREMIUM',premiumVigente:true});
 const cfg=escenario({visibilidad:'PREMIUM'});
 cfg.opciones.consultarMiembroPorUid=async()=>registro;
 assert.equal((await ejecutar(cfg.opciones)).verificacion.autorizado,true);
 registro=cuenta({rol:'ESTANDAR',premiumVigente:false});
 assert.equal((await ejecutar(cfg.opciones)).verificacion.autorizado,false);
});
test('no expone errores internos de los adaptadores',async()=>{
 const {opciones}=escenario({falloRegistro:true});
 const r=await ejecutar(opciones);
 assert.doesNotMatch(JSON.stringify(r),/detalle privado|secreto del adaptador/);
});
