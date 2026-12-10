import { db } from '../database/manager.js'


export const settings = {

  getByField: async (field) => {
    return db('settings')
      .where('field', '=', field)
      .select('*').then(
        rows => {
          if (rows.length === 0) {
            return { success: false, error: `${field} not found` }
          }
          return { success: true, data: rows }
        }).catch(error => {
        return { success: false, error: error }
      })
  },

  updateByField: async (data) => {
    return db('settings')
      .where('field', '=', data.field)
      .update(data).then(
        rows => {
          return { success: true, data: rows }
        }).catch(error => {
        return { success: false, error: error }
      })
  },
}
