const refuse = () => {
  throw new Error('Audit records are append-only and cannot be changed or deleted.');
};

/** Schema plugin: records can be created and read through the app, never changed or removed. */
export const appendOnly = (schema) => {
  schema.pre(
    [
      'updateOne',
      'updateMany',
      'replaceOne',
      'findOneAndUpdate',
      'findOneAndReplace',
      'findOneAndDelete',
      'deleteOne',
      'deleteMany',
    ],
    { query: true, document: true },
    refuse
  );
  schema.pre('save', function guardExisting() {
    if (!this.isNew) refuse();
  });
  schema.statics.bulkWrite = async () => refuse();
  schema.statics.bulkSave = async () => refuse();
};
