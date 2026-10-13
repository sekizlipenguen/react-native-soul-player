// Minimal UIKit doubles for executing the production native lifecycle on macOS.
#import <Foundation/Foundation.h>
#import <dispatch/dispatch.h>
typedef NSUInteger UIInterfaceOrientationMask;
typedef NSInteger UIInterfaceOrientation;
enum { UIInterfaceOrientationUnknown = 0, UIInterfaceOrientationPortrait = 1, UIInterfaceOrientationLandscapeRight = 4 };
enum { UIInterfaceOrientationMaskPortrait = 2, UIInterfaceOrientationMaskLandscape = 24, UIInterfaceOrientationMaskAllButUpsideDown = 26 };
enum { UISceneActivationStateForegroundActive = 0, UIStatusBarAnimationFade = 1 };
@class UIWindow, UIViewController;
@interface UIView : NSObject
@property(nonatomic, weak) UIWindow *window;
@end
@interface UIViewController : NSObject
@property(nonatomic, strong) UIView *view;
@property(nonatomic, strong) UIViewController *presentedViewController;
@property(nonatomic, weak) UIViewController *presentingViewController;
@property(nonatomic, weak) UIViewController *parentViewController;
@property(nonatomic, weak) id navigationController;
@property(nonatomic, assign) NSUInteger orientationUpdates;
- (void)setNeedsStatusBarAppearanceUpdate;
- (void)setNeedsUpdateOfSupportedInterfaceOrientations;
+ (void)attemptRotationToDeviceOrientation;
@end
@interface UINavigationController : UIViewController
@end
@interface UIWindow : NSObject
@property(nonatomic, assign) BOOL isKeyWindow;
@property(nonatomic, strong) UIViewController *rootViewController;
@end
@interface UIScene : NSObject
@property(nonatomic, assign) NSInteger activationState;
@end
@interface UIWindowSceneGeometryPreferencesIOS : NSObject
@property(nonatomic, assign) UIInterfaceOrientationMask mask;
- (instancetype)initWithInterfaceOrientations:(UIInterfaceOrientationMask)mask;
@end
@interface UIWindowScene : UIScene
@property(nonatomic, strong) NSArray<UIWindow *> *windows;
@property(nonatomic, assign) UIInterfaceOrientationMask requestedMask;
@property(nonatomic, assign) NSUInteger geometryUpdates;
- (void)requestGeometryUpdateWithPreferences:(UIWindowSceneGeometryPreferencesIOS *)preferences errorHandler:(void (^)(NSError *))handler;
@end
@interface UIApplication : NSObject
@property(nonatomic, strong) NSSet<UIScene *> *connectedScenes;
@property(nonatomic, strong) UIWindow *keyWindow;
@property(nonatomic, assign) BOOL statusBarHidden;
@property(nonatomic, assign) UIInterfaceOrientationMask hostMask;
@property(nonatomic, assign) BOOL directPlayerPolicy;
+ (instancetype)sharedApplication;
- (UIInterfaceOrientationMask)supportedInterfaceOrientationsForWindow:(UIWindow *)window;
- (void)setStatusBarHidden:(BOOL)hidden withAnimation:(NSInteger)animation;
@end
@interface UIDevice : NSObject
+ (instancetype)currentDevice;
@end
