import { createHmac } from 'node:crypto'; const b=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
export const jwt=c=>{const h=b({alg:'HS256',typ:'JWT'})+'.'+b({exp:4102444800,...c});return h+'.'+createHmac('sha256','x'.repeat(40)).update(h).digest('base64url')};
