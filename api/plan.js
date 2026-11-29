import {createHandler} from '../src/handler.mjs';

const handle = createHandler({});

export default {
  fetch(request) {
    return handle(request,process.env);
  },
};
