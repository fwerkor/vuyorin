import {defineConfig} from 'vite';
export default defineConfig({
  root:'client',publicDir:'public',server:{port:5173,proxy:{
    '/api':'http://127.0.0.1:3300','/auth':'http://127.0.0.1:3300',
    '/ws':{target:'ws://127.0.0.1:3300',ws:true}
  }}
});
