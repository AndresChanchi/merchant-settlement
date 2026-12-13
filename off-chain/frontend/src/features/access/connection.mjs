export function connection(id,valid){
 if(id!=='google')return 'connect';
 if(!valid)throw Error('Google · vuelve a iniciar sesión / sign in again');
 return 'social';
}
