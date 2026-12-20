const { Schema, model } = require('mongoose');

const companySchema = new Schema(
  {
    gstin: { type: String, required: true, unique: true, uppercase: true, trim: true },
    legalName: { type: String, required: true, trim: true },
    tradeName: { type: String, trim: true, default: '' },
    displayName: { type: String, trim: true, default: '' }, // admin-editable workspace name
    address: { type: String, default: '' },
    gstStatus: { type: String, default: '' }, // e.g. Active / Cancelled
    registrationDate: { type: String, default: '' }, // kept as returned by the lookup (dd/mm/yyyy)
    constitution: { type: String, default: '' },
    taxpayerType: { type: String, default: '' },
    stateJurisdiction: { type: String, default: '' },
    gstVerification: {
      verified: { type: Boolean, default: false },
      source: { type: String, required: true }, // which integration returned the data
      lookedUpAt: { type: Date, required: true },
      lookupId: { type: Schema.Types.ObjectId, ref: 'GstLookup' },
    },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

module.exports = model('Company', companySchema);
