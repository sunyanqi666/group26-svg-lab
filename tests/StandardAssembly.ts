import type { ShapeProvider } from '../src/model/ShapeProvider.js';
import builtinShapes from '../plugins/builtin-shapes/index.js';
import { PluginRegistry } from '../src/application/PluginRegistry.js';
import { CreateCommand } from '../src/commands/CreateCommand.js';
import type { CommandContext } from '../src/commands/CommandContext.js';
import { FileDocumentStorage } from '../src/io/FileDocumentStorage.js';
import { SvgReader } from '../src/io/SvgReader.js';
import { ShapeFactory } from '../src/model/ShapeFactory.js';

const registry = new PluginRegistry(() => { throw new Error('no test document'); });
await registry.activate(builtinShapes, builtinShapes.manifest);

export const standardFactory = (additional: readonly ShapeProvider[] = []) => new ShapeFactory([...registry.shapes, ...additional]);
export const standardReader = () => new SvgReader(standardFactory());
export const standardStorage = () => new FileDocumentStorage(standardReader());
export const standardCreate = (session: CommandContext) => new CreateCommand(session, standardFactory());
