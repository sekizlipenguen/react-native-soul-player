#import "SoulOrientationModule.h"
#import <React/RCTReloadCommand.h>
NSString *const RCTTriggerReloadCommandNotification = @"RCTTriggerReloadCommandNotification";
#include <assert.h>
@interface SoulOrientationModule (TestExports)
- (dispatch_queue_t)methodQueue;
- (void)invalidate;
- (void)handleReloadCommand:(NSNotification *)notification;
- (void)lockToLandscape;
- (void)lockToPortrait;
- (void)unlockAllOrientations;
- (void)setImmersiveMode:(BOOL)enabled;
@end
@implementation UIView
@end
@implementation UIViewController
- (instancetype)init { if ((self = [super init])) { self.view = [UIView new]; } return self; }
- (void)setNeedsStatusBarAppearanceUpdate {}
- (void)setNeedsUpdateOfSupportedInterfaceOrientations { self.orientationUpdates++; }
+ (void)attemptRotationToDeviceOrientation {}
@end
@implementation UINavigationController
@end
@implementation UIWindow
@end
@implementation UIScene
@end
@implementation UIWindowSceneGeometryPreferencesIOS
- (instancetype)initWithInterfaceOrientations:(UIInterfaceOrientationMask)mask {
  if ((self = [super init])) { self.mask = mask; } return self;
}
@end
@implementation UIWindowScene
- (void)requestGeometryUpdateWithPreferences:(UIWindowSceneGeometryPreferencesIOS *)preferences errorHandler:(void (^)(NSError *))handler {
  self.requestedMask = preferences.mask; self.geometryUpdates++;
}
@end
@implementation UIApplication
+ (instancetype)sharedApplication { static UIApplication *app; if (!app) { app = [UIApplication new]; } return app; }
- (UIInterfaceOrientationMask)supportedInterfaceOrientationsForWindow:(UIWindow *)window {
  // Real MSA AppDelegate policy: the host owns portrait fallback, player overrides fullscreen.
  UIInterfaceOrientationMask player = SoulPlayerGetOrientationMask();
  return self.directPlayerPolicy || player != UIInterfaceOrientationMaskPortrait ? player : self.hostMask;
}
- (void)setStatusBarHidden:(BOOL)hidden withAnimation:(NSInteger)animation { self.statusBarHidden = hidden; }
@end
@implementation UIDevice
+ (instancetype)currentDevice { static UIDevice *device; if (!device) { device = [UIDevice new]; } return device; }
@end
int main(void) {
  @autoreleasepool {
    UIApplication *app = [UIApplication sharedApplication];
    UIWindowScene *scene = [UIWindowScene new];
    UIWindow *window = [UIWindow new]; window.isKeyWindow = YES;
    UIViewController *root = [UIViewController new];
    UIViewController *modal = [UIViewController new];
    root.presentedViewController = modal; modal.presentingViewController = root;
    root.view.window = window; modal.view.window = window; window.rootViewController = root;
    scene.windows = @[window]; app.connectedScenes = [NSSet setWithObject:scene]; app.keyWindow = window;
    app.hostMask = UIInterfaceOrientationMaskPortrait;
    SoulOrientationModule *old = [SoulOrientationModule new];
    assert([old respondsToSelector:@selector(invalidate)] && "Bridge reload must release owned orientation state");
    assert([old methodQueue] == dispatch_get_main_queue());
    [old lockToLandscape];
    assert(SoulPlayerGetOrientationMask() == UIInterfaceOrientationMaskLandscape);
    NSUInteger rootUpdates = root.orientationUpdates;
    [old invalidate];
    assert(SoulPlayerGetOrientationMask() == UIInterfaceOrientationMaskPortrait);
    assert(scene.requestedMask == UIInterfaceOrientationMaskPortrait);
    assert(root.orientationUpdates > rootUpdates && modal.orientationUpdates > 0);
    assert(!app.statusBarHidden);
    NSUInteger changes = scene.geometryUpdates;
    [old lockToLandscape]; [old unlockAllOrientations]; [old setImmersiveMode:YES]; [old invalidate];
    assert(SoulPlayerGetOrientationMask() == UIInterfaceOrientationMaskPortrait);
    assert(scene.geometryUpdates == changes && !app.statusBarHidden);
    puts("PASS reload releases owned mask synchronously and ignores stale callbacks");

    SoulOrientationModule *unused = [SoulOrientationModule new];
    SoulOrientationModule *new = [SoulOrientationModule new];
    SoulOrientationModule *previous = [SoulOrientationModule new];
    [previous lockToLandscape]; [new lockToLandscape]; [previous invalidate]; [unused invalidate]; [old invalidate];
    assert(SoulPlayerGetOrientationMask() == UIInterfaceOrientationMaskLandscape);
    [new invalidate];
    puts("PASS inactive/old bridges cannot release the new bridge's lock");

    app.hostMask = UIInterfaceOrientationMaskLandscape;
    SoulOrientationModule *host = [SoulOrientationModule new];
    [host lockToLandscape]; [host invalidate];
    assert(SoulPlayerGetOrientationMask() == UIInterfaceOrientationMaskPortrait);
    assert(scene.requestedMask == UIInterfaceOrientationMaskLandscape);
    app.directPlayerPolicy = YES;
    host = [SoulOrientationModule new]; [host lockToLandscape]; [host invalidate];
    assert(scene.requestedMask == UIInterfaceOrientationMaskPortrait);
    app.directPlayerPolicy = NO;
    puts("PASS host landscape fallback and direct-player portrait policy are preserved");

    // JS StatusBar.setHidden(true) precedes the native call in SoulPlayer.
    app.statusBarHidden = YES;
    SoulOrientationModule *immersive = [SoulOrientationModule new];
    [immersive setImmersiveMode:YES]; [immersive setImmersiveMode:NO];
    assert(!app.statusBarHidden);
    [immersive invalidate]; [immersive setImmersiveMode:YES];
    assert(!app.statusBarHidden);
    puts("PASS immersive exit keeps existing behavior and rejects invalidated calls");

    // RN RCTReloadCommand posts this notification synchronously before invoking
    // RCTHost's reload listener. Its new host snapshot must see the released mask.
    app.hostMask = UIInterfaceOrientationMaskPortrait;
    for (NSUInteger reload = 0; reload < 3; reload++) {
      SoulOrientationModule *beforeReload = [SoulOrientationModule new];
      [beforeReload lockToLandscape];
      [[NSNotificationCenter defaultCenter] postNotificationName:RCTTriggerReloadCommandNotification object:nil];
      UIInterfaceOrientationMask newHostSnapshot = [app supportedInterfaceOrientationsForWindow:window];
      assert(newHostSnapshot == UIInterfaceOrientationMaskPortrait);
      assert(scene.requestedMask == UIInterfaceOrientationMaskPortrait);
      SoulOrientationModule *afterReload = [SoulOrientationModule new];
      [afterReload lockToLandscape];
      [beforeReload handleReloadCommand:nil]; [beforeReload lockToPortrait]; [beforeReload invalidate];
      assert(SoulPlayerGetOrientationMask() == UIInterfaceOrientationMaskLandscape);
      [afterReload invalidate];
    }
    app.hostMask = UIInterfaceOrientationMaskLandscape;
    SoulOrientationModule *landscapeHost = [SoulOrientationModule new];
    [landscapeHost lockToLandscape];
    [[NSNotificationCenter defaultCenter] postNotificationName:RCTTriggerReloadCommandNotification object:nil];
    assert(SoulPlayerGetOrientationMask() == UIInterfaceOrientationMaskPortrait);
    assert([app supportedInterfaceOrientationsForWindow:window] == UIInterfaceOrientationMaskLandscape);
    assert(scene.requestedMask == UIInterfaceOrientationMaskLandscape);
    puts("PASS reload notification releases before new host snapshot across repeated reloads and preserves host policy");
  }
  return 0;
}
