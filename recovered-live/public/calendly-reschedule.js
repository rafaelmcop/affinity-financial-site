// Calendly exposes per-invitee rescheduling links, not a reschedule API mutation.
export function calendlyRescheduleUrl(value){try{const u=new URL(value);return u.protocol==='https:'&&['calendly.com','www.calendly.com'].includes(u.hostname)&&!u.username&&!u.password&&!u.port&&/^\/reschedulings\/[a-z0-9_-]+\/?$/i.test(u.pathname)?u.href:'';}catch{return '';}}
