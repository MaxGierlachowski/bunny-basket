package io.mxgi.storeupdates

import android.app.Activity
import android.content.Context
import android.os.Build
import com.google.android.gms.tasks.Task
import com.google.android.play.core.appupdate.AppUpdateManager
import com.google.android.play.core.appupdate.AppUpdateManagerFactory
import com.google.android.play.core.appupdate.AppUpdateOptions
import com.google.android.play.core.install.InstallStateUpdatedListener
import com.google.android.play.core.install.model.AppUpdateType
import com.google.android.play.core.install.model.InstallStatus
import com.google.android.play.core.install.model.UpdateAvailability
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Thin wrapper around Google's Play In-App Updates (flexible flow). When to ask is decided in src/lib/updates.ts. */
class StoreUpdatesModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private var manager: AppUpdateManager? = null
  private val listener = InstallStateUpdatedListener { state ->
    if (state.installStatus() == InstallStatus.DOWNLOADED) sendEvent("onDownloaded")
  }

  /** Created on first use, so builds that do not come from Google Play never talk to it. */
  private fun updates() =
    manager ?: AppUpdateManagerFactory.create(context.applicationContext).also {
      it.registerListener(listener)
      manager = it
    }

  override fun definition() = ModuleDefinition {
    Name("StoreUpdates")
    Events("onDownloaded")

    Function("install") { mapOf("installer" to installer()) }

    AsyncFunction("checkPlay") { promise: Promise ->
      updates().appUpdateInfo.settle(promise) { info ->
        val state = when {
          info.installStatus() == InstallStatus.DOWNLOADED -> "downloaded"
          info.installStatus() in RUNNING -> "none"
          info.updateAvailability() == UpdateAvailability.UPDATE_AVAILABLE -> "available"
          else -> "none"
        }
        promise.resolve(
          mapOf("state" to state, "versionCode" to info.availableVersionCode(), "flexible" to info.isUpdateTypeAllowed(AppUpdateType.FLEXIBLE))
        )
      }
    }

    // Shows Google's dialog. Resolves with false when the person declines.
    AsyncFunction("startPlay") { promise: Promise ->
      val activity = appContext.currentActivity ?: throw Exceptions.MissingActivity()
      updates().appUpdateInfo.settle(promise) { info ->
        updates().startUpdateFlow(info, activity, AppUpdateOptions.defaultOptions(AppUpdateType.FLEXIBLE)).settle(promise) { result ->
          when (result) {
            Activity.RESULT_OK -> promise.resolve(true)
            Activity.RESULT_CANCELED -> promise.resolve(false)
            else -> promise.reject(UpdateException("Google Play could not start the update ($result)", null))
          }
        }
      }
    }

    // Installs the downloaded update and restarts the app.
    AsyncFunction("finishPlay") { promise: Promise ->
      updates().completeUpdate().settle(promise) { promise.resolve(null) }
    }

    OnDestroy {
      manager?.unregisterListener(listener)
    }
  }

  private fun installer(): String? = try {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      context.packageManager.getInstallSourceInfo(context.packageName).installingPackageName
    } else {
      @Suppress("DEPRECATION")
      context.packageManager.getInstallerPackageName(context.packageName)
    }
  } catch (_: Exception) {
    null
  }

  /** Every failure reaches JavaScript as a rejected promise, also one thrown inside a callback. */
  private fun <T> Task<T>.settle(promise: Promise, onSuccess: (T) -> Unit) {
    addOnSuccessListener { value ->
      try {
        onSuccess(value)
      } catch (e: Exception) {
        promise.reject(UpdateException("Google Play update failed", e))
      }
    }
    addOnFailureListener { promise.reject(UpdateException("Google Play update failed", it)) }
  }

  private companion object {
    val RUNNING = setOf(InstallStatus.PENDING, InstallStatus.DOWNLOADING, InstallStatus.INSTALLING)
  }
}

private class UpdateException(message: String, cause: Throwable?) : CodedException("ERR_STORE_UPDATE", message, cause)
