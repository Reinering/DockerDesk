<template>
  <q-dialog persistent>
    <q-card style="width: 80%">
      <q-card-section>
        <div class="text-h6">Proxy Settings</div>
      </q-card-section>

      <q-card-section class="row items-center q-py-sm q-px-md" style="background-color: #f8f9fa; border-bottom: 1px solid #e9ecef;">
        <div class="col">
          <q-btn
            flat
            dense
            color="grey-6"
            style="background-color: #e9ecef; border-radius: 4px; font-size: 16px; padding: 4px 12px;"
          >
            {{t('panel.settings.proxySetting')}}
          </q-btn>
        </div>

        <q-space />

        <q-btn color="grey" :icon="daemonProxies.editIcon" @click="onProxyEdit" >
          <q-tooltip class="bg-amber text-black shadow-4">
            {{t('panel.settings.edit')}}
          </q-tooltip>
        </q-btn>
      </q-card-section>

      <div class="q-pa-md q-gutter-sm">
        <div class="row q-pl-md items-center justify-between bg-grey-2">
          <div class="text-body2">{{ t('panel.settings.proxyMode') }}</div>
          <q-select
            class="bg-grey-3"
            color="blue"
            bg-color="cyan-14"
            v-model="proxyMode"
            :options="proxyModes"
            filled
            dense
            borderless
            emit-value
            transition-show="flip-up"
            transition-hide="flip-down"
            @filter="filterFn"
            style="min-width: 200px"
          >
            <template v-slot:option="scope">
              <q-item v-bind="scope.itemProps">
                <q-item-section>
                  <q-item-label>{{ scope.opt.label }}</q-item-label>
                  <q-item-label caption>{{ scope.opt.desc }}</q-item-label>
                </q-item-section>
              </q-item>
            </template>
          </q-select>
        </div>

        <q-input
          v-if="proxyMode !== 'Disable'"
          :disable="daemonProxies.disable"
          filled
          dense
          bottom-slots
          v-model="daemonProxies.http"
          label="HTTP:"
        >
          <template v-slot:append>
            <q-icon v-if="daemonProxies.http !== ''" name="close" @click="daemonProxies.http = ''" class="cursor-pointer" />
          </template>
        </q-input>

        <q-input
          v-if="proxyMode !== 'Disable'"
          :disable="daemonProxies.disable"
          filled
          dense
          bottom-slots
          v-model="daemonProxies.https"
          label="HTTPS"
        >
          <template v-slot:append>
            <q-icon v-if="daemonProxies.https !== ''" name="close" @click="daemonProxies.https = ''" class="cursor-pointer" />
          </template>

        </q-input>

        <q-input
          v-if="proxyMode !== 'Disable'"
          :disable="daemonProxies.disable"
          filled
          dense
          bottom-slots
          v-model="daemonProxies.byPass"
          label="Bypass proxy settings for these hosts and domains:"
        >
          <template v-slot:append>
            <q-icon v-if="daemonProxies.byPass !== ''" name="close" @click="daemonProxies.byPass = ''" class="cursor-pointer" />
          </template>
        </q-input>
      </div>

      <q-card-actions align="right">
        <q-btn :label="t('cancel')" class="q-mt-md"  color="negative" @click="props.onClose()" />
        <q-btn :label="t('ok')" class="q-mt-md" type="submit" color="blue" @click="onSave" />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup>
import { clientConfig } from 'src/common/config.js'

const props = defineProps({

  onClose: {
    type: Function,
    default: () => {}
  },
})


import { inject, reactive, ref, watch, onMounted, onUnmounted, defineProps } from 'vue'
import { isEmptyObj } from 'src/utils/common.js'


const $q = inject("$q")
const router = inject("router")
const route = inject("route")
const t = inject("t")


const filterFn = (val, update, abort) => {
  if (proxyModes.length !== 0) {
    // already loaded
    update()
    return
  }

  setTimeout(() => {
    update(() => {})
  }, 2000)
}

const proxyModes = [
  { label: t('panel.settings.disableMode'), value: 'Disable', desc: 'Disable' },
  { label: t('panel.settings.systemMode'), value: 'System', desc: 'System' },
  { label: t('panel.settings.manualMode'), value: 'Manual', desc: 'Manual' },
]
const proxyMode = ref("Disable")
const daemonProxies = reactive({
  http: '',
  https: '',
  byPass: '',
  disable: true,
  editIcon: "edit"
})

const onProxyEdit = () => {
  if (proxyMode.value === "Manual") {
    daemonProxies.disable = !daemonProxies.disable
  }

  if (daemonProxies.disable) {
    daemonProxies.editIcon = "edit"
  } else {
    daemonProxies.editIcon = "edit_off"
  }
}

const onSave = () => {

  const mode = proxyMode.value.toLowerCase()
  const data = {
    mode
  }
  if (mode === "manual") {
    if (daemonProxies.https.length > 0) {
      data.proxy = daemonProxies.https
    } else if (daemonProxies.http.length > 0) {
      data.proxy = daemonProxies.http
    }
  }

  window.wslTerminal.setProxy(data).then((result) => {
    if (result.success) {

      $q.notify({
        type: 'positive',
        position: clientConfig.quasar.notify.position,
        message: t('wsl.configModifySuccess')
      })

      props.onClose()
    } else {
      $q.notify({
        type: 'negative',
        position: clientConfig.quasar.notify.position,
        message: `${t('wsl.configModifyFail')}: ${result.error}`
      })
    }
  })
}


const init = () => {

  window.wslTerminal.getProxy().then((result) => {

    if (!result.success) return

    if (result.data.indexOf('直接访问(没有代理服务器)') !== -1) return
    if (result.data.indexOf('代理服务器') !== -1) {
      proxyMode.value = "System"
    }

  })
}

onMounted(() => {
  init()
})

onUnmounted(() => {

})

watch(proxyMode, (newVal, oldVal) => {
  if (newVal === "System") {
    window.myWindowAPI.getProxy().then((result) => {
      if (!isEmptyObj(result)) {
        daemonProxies.http = result.http
        daemonProxies.https = result.https
        daemonProxies.byPass = result.byPass
      }
    })
  } else {
    // daemonProxies.http = ''
    // daemonProxies.https = ''
    // daemonProxies.byPass = ''
  }
})


</script>

<style scoped>

</style>
