import { createApp } from 'vue'
import 'element-plus/dist/index.css'
import { createPinia } from 'pinia'
import App from './App.vue'
import './theme/tokens.css'

createApp(App).use(createPinia()).mount('#app')
