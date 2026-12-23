import { shallowRef, toRef, unref, watch } from 'vue-demi'
import { useVuelidate } from '@vuelidate/core'

/**
 * Checks if two rules objects describe the same rules. Rules written inline in a template are a new object on every
 * render, and rebuilding the results for those would re-render the parent again, without end.
 * Functions count as the same, because `useVuelidate` also compares validators only by their name and `$params`.
 * Refs are compared by their current value, because a `computed` written inline is a new one on every render too.
 * @param {*} a
 * @param {*} b
 * @return {Boolean}
 */
function isSameRules (a, b) {
  a = unref(a)
  b = unref(b)
  if (a === b || (typeof a === 'function' && typeof b === 'function')) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every(key => key in b && isSameRules(a[key], b[key]))
}

export default {
  name: 'ValidateEach',
  props: {
    rules: {
      type: Object,
      required: true
    },
    state: {
      type: Object,
      required: true
    },
    options: {
      type: Object,
      default: () => ({})
    },
    index: {
      type: Number,
      default: 0
    }
  },
  setup (props, { slots }) {
    const rules = shallowRef(props.rules)
    watch(() => props.rules, (newRules) => {
      if (!isSameRules(rules.value, newRules)) rules.value = newRules
    })
    const v = useVuelidate(rules, toRef(props, 'state'), props.options)
    return () => slots.default({ v: v.value })
  }
}
