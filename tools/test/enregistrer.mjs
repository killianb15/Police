import { register } from 'module';
import { pathToFileURL } from 'url';
register(pathToFileURL('./tools/test/crochets.mjs').href);
