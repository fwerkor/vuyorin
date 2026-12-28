import {defineConfig} from 'vite';
export default defineConfig({
  root:'client',publicDir:'public',server:{port:5183,proxy:{
    '/api':'http://127.0.0.1:3300','/auth':'http://127.0.0.1:3300',
    '/ws':{target:'ws://localhost:3300',ws:true}
  }}
});
