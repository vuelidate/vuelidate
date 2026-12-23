import { computed, h, isVue3, nextTick, reactive, ref, unref } from 'vue-demi'
import { mount, flushPromises } from '../test-utils'
import { useVuelidate } from '../../../src'
import ValidateEach from '@vuelidate/components/src/ValidateEach'

const required = (value) => !!value

// Vue 2 takes the props and slots of a component in one data object
const hValidateEach = (props, slot) => isVue3
  ? h(ValidateEach, props, { default: slot })
  : h(ValidateEach, { props, scopedSlots: { default: slot } })

const mountValidateEach = () => {
  let captured
  const state = reactive({
    members: [{ human: true, name: '', nick: '' }]
  })
  const rulesPerMember = computed(() =>
    state.members.map((member) =>
      member.human
        ? { name: { required } }
        : { nick: { required } }
    )
  )
  const wrapper = mount({
    name: 'validateEachHarness',
    setup () {
      return () =>
        hValidateEach(
          { rules: rulesPerMember.value[0], state: state.members[0] },
          ({ v }) => {
            captured = v
            return h('div')
          }
        )
    }
  })
  return { wrapper, state, getV: () => captured }
}

describe('ValidateEach', () => {
  it('revalidates with new rules when the rules prop is replaced', async () => {
    const { state, getV } = mountValidateEach()
    await flushPromises()

    // initially the `human` rule set applies: `name` is required, `nick` has no rules
    expect(getV().name).toBeTruthy()
    expect(getV().nick).toBeUndefined()

    state.members[0].human = false
    await nextTick()
    await flushPromises()

    // after switching to non-human, the `nick` rule set should apply instead
    expect(getV().nick).toBeTruthy()
    expect(getV().name).toBeUndefined()

    // the new rules must be live: empty nick is invalid once dirty
    getV().nick.$touch()
    await flushPromises()
    expect(getV().nick.$invalid).toBe(true)
  })

  const mountWithRules = (rules) => {
    let captured
    const state = reactive({ name: '', nick: '' })
    mount({
      setup: () => () => hValidateEach({ rules, state }, ({ v }) => {
        captured = v
        return h('div')
      })
    })
    return () => captured
  }

  it('tracks a reactive rules object that is changed in place', async () => {
    const rules = reactive({ name: {} })
    const getV = mountWithRules(rules)
    await flushPromises()

    rules.name = { required }
    await nextTick()
    await flushPromises()

    expect(getV().name.required).toBeTruthy()
  })

  it('tracks a computed inside a plain rules object', async () => {
    const isRequired = ref(false)
    const getV = mountWithRules({ name: computed(() => isRequired.value ? { required } : {}) })
    await flushPromises()

    isRequired.value = true
    await nextTick()
    await flushPromises()

    expect(getV().name.required).toBeTruthy()
  })

  it.each([
    ['a plain param', () => 3],
    ['a computed param', () => computed(() => 3)]
  ])('does not re-render endlessly when the rules are written inline with %s', async (_, createMin) => {
    const minLength = (min) => ({ $validator: (value) => value.length >= unref(min), $params: { min } })
    const state = reactive({ name: '' })
    let renders = 0
    mount({
      setup () {
        const v = useVuelidate()
        return () => {
          renders++
          return h('div', [
            String(v.value.$invalid),
            hValidateEach(
              { rules: { name: { required, minLength: minLength(createMin()) } }, state },
              ({ v }) => h('i', String(v.$invalid))
            )
          ])
        }
      }
    })
    await flushPromises()

    expect(renders).toBeLessThan(10)
  })
})
