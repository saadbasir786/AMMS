<?php

use App\Http\Middleware\AuthenticateTerminal;
use App\Http\Middleware\AuthenticateTerminalSession;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Illuminate\Validation\ValidationException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
        then: function (): void {
            Route::middleware(['api', 'auth:sanctum'])
                ->prefix('api')
                ->group(base_path('routes/admin-capabilities.php'));
        },
    )
    ->withCommands([__DIR__.'/../app/Console/Commands'])
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->alias(['terminal.auth' => AuthenticateTerminal::class, 'terminal.session.auth' => AuthenticateTerminalSession::class]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(fn (Request $request) => $request->is('api/*') || $request->expectsJson());
        $exceptions->render(function (Throwable $e, Request $request) {
            if (! $request->is('api/*') && ! $request->expectsJson()) {
                return null;
            }
            if ($e instanceof AuthenticationException) {
                return response()->json(['success' => false, 'code' => 'UNAUTHORIZED', 'message' => 'برای ادامه، وارد حساب کاربری شوید.', 'errors' => new stdClass], 401);
            }
            $status = method_exists($e, 'getStatusCode') ? $e->getStatusCode() : 500;
            if ($e instanceof ValidationException) {
                return response()->json(['success' => false, 'code' => 'VALIDATION_ERROR', 'message' => 'اطلاعات واردشده معتبر نیست.', 'errors' => $e->errors()], 422);
            }
            $message = $e->getMessage() ?: 'خطای غیرمنتظره در سیستم رخ داد.';
            $code = is_string($message) && preg_match('/^[A-Z0-9_]+$/', $message) ? $message : ($e instanceof AuthorizationException || $status === 403 ? 'FORBIDDEN' : ($status === 401 ? 'UNAUTHORIZED' : ($status === 422 ? 'VALIDATION_ERROR' : 'SERVER_ERROR')));
            $domainMessages = [
                'SCHEDULE_PROPOSAL_CHANGED' => 'پیشنهاد زمان‌بندی تغییر کرده یا پذیرفته شده است. وضعیت را تازه و آخرین پیشنهاد را بررسی کنید.',
                'SCHEDULE_NOT_ACCEPTABLE' => 'این پیشنهاد دیگر قابل پذیرش نیست. وضعیت را تازه کنید.',
                'INVALID_SCHEDULE_TIME' => 'زمان آغاز باید در آینده و زمان پایان پس از آغاز جلسه باشد.',
                'INTERNAL_VENUE_UNAVAILABLE' => 'محل انتخاب‌شده در دسترس نیست. محل دیگری انتخاب کنید.',
                'PARTICIPANT_LIST_CHANGED' => 'فهرست اشتراک‌کنندگان این ریاست تغییر کرده است. وضعیت را تازه کنید و فهرست را دوباره بررسی کنید.',
                'PARTICIPANTS_ALREADY_CONFIRMED' => 'فهرست این ریاست قبلاً تأیید شده و قابل تغییر نیست.',
                'PARTICIPANT_ALREADY_NOMINATED' => 'یکی از کارمندان قبلاً از سوی ریاست دیگر معرفی شده است.',
                'PARTICIPANT_OUTSIDE_ALLOWED_UNITS' => 'یکی از کارمندان انتخاب‌شده خارج از محدودهٔ ریاست است.',
                'INVALID_PARTICIPANT' => 'یکی از اشتراک‌کنندگان انتخاب‌شده فعال یا معتبر نیست.',
                'PARTICIPANT_CHANGE_APPROVER_CANNOT_FINALIZE' => 'تأییدکننده نمی‌تواند همان پرونده را نهایی کند؛ مدیریت اجرائیهٔ دیگری باید آن را نهایی کند.',
                'HIGH_AUTHORITY_SCHEDULE_CONFLICT' => 'این زمان با برنامهٔ مقام عالی در تعارض است.',
                'CHAIRPERSON_SCHEDULE_CONFLICT' => 'این زمان با برنامهٔ رئیس جلسه در تعارض است.',
                'PARTICIPANT_SCHEDULE_CONFLICT' => 'این زمان با برنامهٔ یکی از اشتراک‌کنندگان در تعارض است.',
                'INTERNAL_VENUE_SCHEDULE_CONFLICT' => 'این زمان با رزرو محل داخلی در تعارض است.',
                'PARTICIPANT_CHANGE_FINALIZATION_REQUIRED' => 'پس از تأیید رئیس، مدیریت اجرائیه باید تغییرات اعضا را نهایی کند.',
                'PARTICIPANT_CHANGE_APPROVAL_INVALIDATED' => 'محتوای پرونده پس از تأیید تغییر کرده است؛ پرونده را بازبینی و دوباره برای تأیید ارسال کنید.',
                'PARTICIPANT_VERSION_CHANGED_REVIEW_REQUIRED' => 'فهرست رسمی اعضا تغییر کرده است؛ مبنای پرونده را به‌روزرسانی و دوباره برای تأیید ارسال کنید.',
                'MEETING_SCHEDULE_CHANGED_REVIEW_REQUIRED' => 'زمان جلسه پس از بررسی تغییر کرده است؛ مبنای پرونده را به‌روزرسانی و دوباره برای تأیید ارسال کنید.',
                'UNAUTHORIZED_PARTICIPANT_CHANGE_FINALIZATION' => 'نهایی‌سازی این پرونده فقط برای مدیریت اجرائیهٔ همان ریاست مجاز است.',
                'EMPLOYEE_INACTIVE' => 'یکی از کارکنان پیشنهادی دیگر فعال نیست؛ پرونده را بازبینی و دوباره برای تأیید ارسال کنید.',
                'EMPLOYEE_OUTSIDE_PARTICIPANT_DOMAIN' => 'حوزهٔ سازمانی یکی از کارکنان پیشنهادی تغییر کرده است؛ پرونده را بازبینی و دوباره برای تأیید ارسال کنید.',
                'CHAIRPERSON_PARTICIPANT_REQUIRED' => 'رئیس جلسه باید در فهرست نهایی اشتراک‌کنندگان باقی بماند.',
                'UNIT_PARTICIPANT_REQUIRED' => 'فهرست نهایی باید دست‌کم یک اشتراک‌کننده از ریاست مربوط داشته باشد.',
                'DUPLICATE_FINAL_PARTICIPANTS' => 'فهرست نهایی شامل اشتراک‌کنندهٔ تکراری است؛ پرونده را بازبینی کنید.',
            ];
            $displayMessage = $domainMessages[$code] ?? (preg_match('/^[A-Z0-9_]+$/', $message) ? 'این عملیات برای شما مجاز نیست.' : $message);

            return response()->json(['success' => false, 'code' => $code, 'message' => $displayMessage, 'errors' => new stdClass], $status);
        });
    })->create();
