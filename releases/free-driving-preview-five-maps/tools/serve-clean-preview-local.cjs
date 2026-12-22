const path=require('node:path');
const [source,port,raw]=process.argv.slice(2);
process.env.ARCHIPELAGO_RAM_HTTP_PORT=port;
const build=path.join(__dirname,'build-clean-preview-local.cjs');
process.argv=[process.execPath,build,source,path.join(__dirname,'unwritten-ram-static'),raw];
require(build);
