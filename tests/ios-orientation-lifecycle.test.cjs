const assert = require('node:assert/strict');
const {test} = require('node:test');
const {mkdtempSync, mkdirSync, writeFileSync, rmSync} = require('node:fs');
const {tmpdir} = require('node:os');
const {join} = require('node:path');
const {spawnSync} = require('node:child_process');

test('native orientation ownership survives actual module invalidation and host fallback', {
  skip: process.platform !== 'darwin' ? 'Foundation native lifecycle harness requires macOS; UIKit device verification is separate' : false,
}, () => {
  const temp = mkdtempSync(join(tmpdir(), 'soul-orientation-'));
  try {
    mkdirSync(join(temp, 'React'));
    writeFileSync(join(temp, 'React/RCTBridgeModule.h'), '#import <Foundation/Foundation.h>\n@protocol RCTBridgeModule <NSObject>\n@end\n#define RCT_EXPORT_MODULE(...)\n#define RCT_EXPORT_METHOD(method) - (void)method\n');
    writeFileSync(join(temp, 'React/RCTInvalidating.h'), '#import <Foundation/Foundation.h>\n@protocol RCTInvalidating <NSObject>\n- (void)invalidate;\n@end\n');
    writeFileSync(join(temp, 'React/RCTReloadCommand.h'), '#import <Foundation/Foundation.h>\nextern NSString *const RCTTriggerReloadCommandNotification;\n');
    const native = join(__dirname, '../ios/SoulPlayer');
    const fixture = join(__dirname, 'fixtures/ios-orientation');
    const executable = join(temp, 'lifecycle');
    // Compile the production .m directly; only framework dependencies are doubles.
    const compile = spawnSync('clang', ['-fobjc-arc', '-fblocks', '-framework', 'Foundation', '-I', temp, '-I', fixture, '-I', native,
      join(native, 'SoulOrientationModule.m'), join(fixture, 'lifecycle.m'), '-o', executable], {encoding: 'utf8'});
    assert.equal(compile.status, 0, compile.stderr || compile.error?.message);
    const run = spawnSync(executable, [], {encoding: 'utf8'});
    assert.equal(run.status, 0, run.stderr || run.error?.message);
    assert.equal((run.stdout.match(/^PASS /gm) || []).length, 5, run.stdout);
  } finally {
    rmSync(temp, {recursive: true, force: true});
  }
});
