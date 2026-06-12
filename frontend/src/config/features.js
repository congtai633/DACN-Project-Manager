const env = process.env;

const features = {
  MODAL_QUEUE: env.FEATURE_MODAL_QUEUE === 'true',
  FORGOT_PASSWORD: env.FEATURE_FORGOT_PASSWORD === 'true',
  GOVERNANCE_V2: env.FEATURE_GOVERNANCE_V2 === 'true',
};

export default features;
