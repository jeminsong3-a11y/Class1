var LeanPlayerCore = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __esm = (fn, res) => function __init() {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  };
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
  var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);

  // dashling/SettingsConstants.ts
  var defaultSafeBufferSeconds, defaultTargetQuality;
  var init_SettingsConstants = __esm({
    "dashling/SettingsConstants.ts"() {
      defaultSafeBufferSeconds = 12;
      defaultTargetQuality = {
        audio: 2,
        video: 2
      };
    }
  });

  // dashling/Settings.ts
  var defaultSettings;
  var init_Settings = __esm({
    "dashling/Settings.ts"() {
      init_SettingsConstants();
      defaultSettings = {
        // The manifest object to use, if you want to skip the serial call to fetch the xml.
        manifest: null,
        // Default start time for video, in seconds.
        startTime: 0,
        // If auto bitrate regulation is enabled.
        isABREnabled: true,
        // Randomize bitrate (testing purposes)
        isRBREnabled: false,
        // The quality to use if we have ABR disabled, or if default bandwidth is not available.
        targetQuality: defaultTargetQuality,
        // The quality limit for ABR operation. Like targetQuality, this is a map of streamname -> representation index.
        // By default, ABR quality will adjust all the way to the maximum in the MPD if bandwidth allows.
        // Work item #2905481: Remove @typescript-eslint/no-non-null-assertion overrides
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        abrLimitQuality: null,
        // If we should auto play the video when enough buffer is available.
        shouldAutoPlay: true,
        // Logs debug data to console.
        logToConsole: false,
        // Number of buffered seconds in which we will start to be more aggressive on estimates.
        safeBufferSeconds: defaultSafeBufferSeconds,
        // Number of buffered seconds before we stop buffering more.
        maxBufferSeconds: 119.5,
        // Number by which the estimated download time is multiplied to calculate the request stagger time
        requestStaggerTimeMultiple: 1.4,
        // Max number of simultaneous requests per stream.
        maxConcurrentRequests: {
          audio: 4,
          video: 6
        },
        // Max number of fragments each stream can be ahead of the other stream by.
        maxSegmentLeadCount: {
          audio: 1,
          video: 5
        },
        // Default bytes per second, used to determine default request staggering taken from (480p quality) default preset for ODSP encoding.
        // 1200000 bits per second / 8 = 150,000 Bytes per second
        defaultBandwidth: 15e4,
        // Default request timeout
        requestTimeout: 3e4,
        // Number of attempts beyond original request to try downloading something.
        maxRetries: 3,
        // Millisecond delays between retries.
        delaysBetweenRetries: [200, 1500, 3e3],
        // Milliseconds that a request must be to register as a 'download' that triggers the download event (used for ignoring cache responses.)
        requestCacheThreshold: 80,
        // Optional override for manifest baseurl.
        baseUrlOverride: null,
        // A callback function can be provided to transform the request url and/or add headers before each request is made.
        preprocessRequest: null,
        getRequestParametersAsync: null,
        fetchRequestAsync: null,
        getDiagnosticInfo: null,
        testConnectivity: null,
        // How far from the end the missing segment has to be to throw sourceBufferMissingAppendedFragment. Non-positive number.
        missingSegmentThreshold: 0,
        // A callback function that publish response metadata.
        publishResponseMetaData: null,
        // A callback function that publish api stats for telemetry.
        publishAPIStats: null,
        // A callback function that publish operation stats for telemetry.
        publishOperationStats: null,
        // A callback function that publish generic telemetry information.
        publishTelemetryInfo: null,
        // A callback function that publish event info.
        publishEventInfo: null,
        // controls if the new implementation of decryptor with parallel protection key call is enabled.
        isDecryptorV2Enabled: true,
        // A callback function that gets the protection key
        // Work item #2905481: Remove @typescript-eslint/no-non-null-assertion overrides
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        getKeyAsync: null,
        // A value indicating whether video has NoEncryptionCDNPlayback enabled
        NoEncryptionCDNPlayback: false,
        // A value indicating whether flushing buffered data during stream reset is enabled.
        flushBufferredDataDuringStreamReset: false,
        // When request for a segment times out at client side, following boolean decides if retries happen for
        // same quality or different one.
        useOtherTracksDuringTimeouts: true,
        // Check for cors issue when XHR fails without any status.
        checkForCorsErrors: false,
        // Instead of erroring out pre-emptively let playback continue and handle stalls
        checkForPlaybackStallsOnDemand: false,
        // Limit starting bandwidth to min of whats in local storage and default bandwidth.
        limitMaxDefaultbandwidth: false,
        // Current session id.
        // Work item #2905481: Remove @typescript-eslint/no-non-null-assertion overrides
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        playbackSessionId: null,
        // adds max retries check at requestManger layer in additional to request layers.
        enableMaxRetriesCheckInRequestManager: false,
        // pre-transcode settings
        preTranscode: {
          enabled: false,
          segmentCount: 0
        },
        // controls if decryption errors investigation is enabled.
        isDecryptionErrorsInvestigationEnabled: false
      };
    }
  });

  // Q:/git/odsp-web/odsp-common/utilities/async/src/events/Events.ts
  function isDOMEventTarget(target) {
    return !!target && typeof target.addEventListener === "function";
  }
  function isEventTarget(target) {
    return !!target && !!target.__events__;
  }
  function raise(target, eventName, eventArgs, bubbleEvent) {
    let finalTarget = target;
    let retVal;
    if (isDOMEventTarget(finalTarget)) {
      if (document.createEvent) {
        const ev = document.createEvent("HTMLEvents");
        ev.initEvent(eventName, bubbleEvent, true);
        ev.args = eventArgs;
        retVal = finalTarget.dispatchEvent(ev);
      }
    } else {
      while (finalTarget && retVal !== false) {
        if (isEventTarget(finalTarget)) {
          const events = finalTarget.__events__;
          const eventRecords = events[eventName];
          for (const id in eventRecords) {
            if (Object.prototype.hasOwnProperty.call(eventRecords, id)) {
              const eventRecordList = eventRecords[id];
              for (let listIndex = 0; retVal !== false && listIndex < eventRecordList.length; listIndex++) {
                const record = eventRecordList[listIndex];
                if (record.objectCallback) {
                  retVal = record.objectCallback.call(record.parent, eventArgs);
                }
              }
            }
          }
          finalTarget = bubbleEvent ? finalTarget.parent : null;
        } else {
          finalTarget = null;
        }
      }
    }
    return retVal;
  }
  var init_Events = __esm({
    "Q:/git/odsp-web/odsp-common/utilities/async/src/events/Events.ts"() {
    }
  });

  // Q:/git/odsp-web/odsp-common/utilities/async/src/events/EventGroup.ts
  function logToErrorHelper(error) {
    setTimeout(() => {
      throw error;
    }, 0);
  }
  var _EventGroup, EventGroup;
  var init_EventGroup = __esm({
    "Q:/git/odsp-web/odsp-common/utilities/async/src/events/EventGroup.ts"() {
      init_Events();
      _EventGroup = class _EventGroup {
        /** parent: the context in which events attached to non-HTMLElements are called */
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        constructor(parent, onError = logToErrorHelper) {
          __publicField(this, "_parent");
          __publicField(this, "_eventRecords");
          __publicField(this, "_id", _EventGroup._uniqueId++);
          __publicField(this, "_isDisposed");
          __publicField(this, "_onError");
          this._parent = parent;
          this._onError = onError;
          this._eventRecords = [];
        }
        /**
         *  Events raised here by default have bubbling set to false and cancelable set to true.
         *  This applies also to built-in events being raised manually here on HTMLElements,
         *  which may lead to unexpected behavior if it differs from the defaults.
         */
        static raise(target, eventName, eventArgs, bubbleEvent) {
          return raise(target, eventName, eventArgs, bubbleEvent);
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        static isObserved(target, eventName) {
          const events = target && target.__events__;
          return !!events && !!events[eventName];
        }
        /** Check to see if the target has declared support of the given event. */
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        static isDeclared(target, eventName) {
          const declaredEvents = target && target.__declaredEvents;
          return !!declaredEvents && !!declaredEvents[eventName];
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        static stopPropagation(event) {
          if (event.stopPropagation) {
            event.stopPropagation();
          }
        }
        dispose() {
          if (!this._isDisposed) {
            this._isDisposed = true;
            this.off();
            this._parent = null;
          }
        }
        /** On the target, attach a set of events, where the events object is a name to function mapping. */
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        onAll(target, events, useCapture) {
          for (const eventName in events) {
            this.on(target, eventName, events[eventName], useCapture);
          }
        }
        /** On the target, attach an event whose handler will be called in the context of the parent
         * of this instance of EventGroup.
         */
        on(target, eventName, callback, useCapture) {
          if (eventName.indexOf(",") > -1) {
            const events = eventName.split(/[ ,]+/);
            for (let i = 0; i < events.length; i++) {
              this.on(target, events[i], callback, useCapture);
            }
          } else {
            const parent = this._parent;
            const eventRecord = {
              target,
              eventName,
              parent,
              callback,
              // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
              objectCallback: null,
              // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
              elementCallback: null,
              // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
              useCapture
            };
            const events = target.__events__ = target.__events__ || {};
            events[eventName] = events[eventName] || {
              count: 0
            };
            events[eventName][this._id] = events[eventName][this._id] || [];
            events[eventName][this._id].push(eventRecord);
            events[eventName].count++;
            if (isDOMEventTarget(target)) {
              const processElementEvent = (...args) => {
                if (this._isDisposed) {
                  return;
                }
                let result;
                try {
                  result = callback.apply(parent, args);
                  if (result === false && args[0] && args[0].preventDefault) {
                    const e = args[0];
                    e.preventDefault();
                    _EventGroup.stopPropagation(e);
                  }
                } catch (e) {
                  this._onError(e);
                }
                return result;
              };
              eventRecord.elementCallback = processElementEvent;
              target.addEventListener(eventName, processElementEvent, useCapture);
            } else {
              const processObjectEvent = (...args) => {
                if (this._isDisposed) {
                  return;
                }
                return callback.apply(parent, args);
              };
              eventRecord.objectCallback = processObjectEvent;
            }
            this._eventRecords.push(eventRecord);
          }
        }
        off(target, eventName, callback, useCapture) {
          for (let i = 0; i < this._eventRecords.length; i++) {
            const eventRecord = this._eventRecords[i];
            if ((!target || target === eventRecord.target) && (!eventName || eventName === eventRecord.eventName) && (!callback || callback === eventRecord.callback) && (typeof useCapture !== "boolean" || useCapture === eventRecord.useCapture)) {
              const events = eventRecord.target.__events__;
              const targetArrayLookup = events[eventRecord.eventName];
              const targetArray = targetArrayLookup ? targetArrayLookup[this._id] : null;
              if (targetArray) {
                if (targetArray.length === 1 || !callback) {
                  targetArrayLookup.count -= targetArray.length;
                  delete events[eventRecord.eventName][this._id];
                } else {
                  targetArrayLookup.count--;
                  targetArray.splice(targetArray.indexOf(eventRecord), 1);
                }
                if (!targetArrayLookup.count) {
                  delete events[eventRecord.eventName];
                }
              }
              if (eventRecord.elementCallback) {
                if (eventRecord.target.removeEventListener) {
                  eventRecord.target.removeEventListener(
                    eventRecord.eventName,
                    eventRecord.elementCallback,
                    eventRecord.useCapture
                  );
                }
              }
              this._eventRecords.splice(i--, 1);
            }
          }
        }
        /** Trigger the given event in the context of this instance of EventGroup. */
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        raise(eventName, eventArgs, bubbleEvent) {
          return _EventGroup.raise(this._parent, eventName, eventArgs, bubbleEvent);
        }
        /** Declare an event as being supported by this instance of EventGroup. */
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        declare(event) {
          const declaredEvents = this._parent.__declaredEvents = this._parent.__declaredEvents || {};
          if (typeof event === "string") {
            declaredEvents[event] = true;
          } else {
            for (let i = 0; i < event.length; i++) {
              declaredEvents[event[i]] = true;
            }
          }
        }
      };
      __publicField(_EventGroup, "_uniqueId", 0);
      EventGroup = _EventGroup;
    }
  });

  // dashling/Async.ts
  var nativeClearTimeout, nativeSetTimeout, nativeSetInterval, Async;
  var init_Async = __esm({
    "dashling/Async.ts"() {
      ({
        clearTimeout: nativeClearTimeout,
        setTimeout: nativeSetTimeout,
        setInterval: nativeSetInterval
      } = window);
      Async = class {
        constructor(parent) {
          __publicField(this, "_parent");
          __publicField(this, "_throttleIds");
          __publicField(this, "_timeoutIds");
          this._parent = parent;
          this._throttleIds = {};
          this._timeoutIds = {};
        }
        dispose() {
          if (this._throttleIds) {
            for (const id in this._throttleIds) {
              nativeClearTimeout(this._throttleIds[id]);
            }
            this._throttleIds = null;
          }
          for (const id in this._timeoutIds) {
            nativeClearTimeout(Number(id));
          }
          this._timeoutIds = null;
        }
        setTimeout(func, delay) {
          return this._setTimer(func, delay, nativeSetTimeout);
        }
        setInterval(func, delay) {
          return this._setTimer(func, delay, nativeSetInterval);
        }
        // Per specification, clearTimeout and clearInterval are interchangeable
        clearTimeout(timeoutId) {
          nativeClearTimeout(timeoutId);
          if (this._timeoutIds) {
            delete this._timeoutIds[timeoutId];
          }
        }
        throttle(func, id, minTime) {
          const throttleIds = this._throttleIds;
          if (!throttleIds) {
            return;
          }
          if (!throttleIds[id]) {
            throttleIds[id] = nativeSetTimeout(() => {
              func.apply(this._parent);
              delete throttleIds[id];
            }, minTime);
          }
        }
        _setTimer(func, delay, set) {
          if (this._timeoutIds) {
            let timeoutId;
            timeoutId = set(() => {
              if (this._timeoutIds) {
                delete this._timeoutIds[timeoutId];
              }
              func.apply(this._parent);
            }, delay);
            if (timeoutId) {
              this._timeoutIds[timeoutId] = timeoutId;
            }
            return timeoutId;
          }
          return 0;
        }
      };
    }
  });

  // dashling/MetricSet.ts
  var MetricSet;
  var init_MetricSet = __esm({
    "dashling/MetricSet.ts"() {
      MetricSet = class _MetricSet {
        constructor(max) {
          __publicField(this, "metricValues");
          __publicField(this, "average");
          __publicField(this, "min");
          __publicField(this, "max");
          __publicField(this, "_max");
          this.reset();
          this._max = max;
        }
        append(value) {
          const { average, metricValues } = this;
          const len = metricValues.push(value);
          let averageDelta = (value - average) / len;
          if (len > this._max) {
            averageDelta += (average + averageDelta - metricValues.shift()) / (len - 1);
          }
          this.average += averageDelta;
          this.min = Math.min(value, this.min);
          this.max = Math.max(value, this.max);
        }
        reset() {
          this.metricValues = [];
          this.average = this.min = this.max = 0;
        }
        /**
         * Creates a copy of this MetricSet with the same values and computed stats.
         */
        clone() {
          const copy = new _MetricSet(this._max);
          copy.metricValues = [...this.metricValues];
          copy.average = this.average;
          copy.min = this.min;
          copy.max = this.max;
          return copy;
        }
      };
    }
  });

  // dashling/DashlingEnums.ts
  var DashlingSessionState, DashlingRequestState, VideoElementError;
  var init_DashlingEnums = __esm({
    "dashling/DashlingEnums.ts"() {
      DashlingSessionState = /* @__PURE__ */ ((DashlingSessionState2) => {
        DashlingSessionState2[DashlingSessionState2["disconnected"] = -2] = "disconnected";
        DashlingSessionState2[DashlingSessionState2["error"] = -1] = "error";
        DashlingSessionState2[DashlingSessionState2["idle"] = 0] = "idle";
        DashlingSessionState2[DashlingSessionState2["initializing"] = 1] = "initializing";
        DashlingSessionState2[DashlingSessionState2["manifestFetched"] = 2] = "manifestFetched";
        DashlingSessionState2[DashlingSessionState2["aeskeyfetched"] = 3] = "aeskeyfetched";
        DashlingSessionState2[DashlingSessionState2["mediaSourceInitStarted"] = 4] = "mediaSourceInitStarted";
        DashlingSessionState2[DashlingSessionState2["mediaSourceInitialized"] = 5] = "mediaSourceInitialized";
        DashlingSessionState2[DashlingSessionState2["buffering"] = 6] = "buffering";
        DashlingSessionState2[DashlingSessionState2["playing"] = 7] = "playing";
        DashlingSessionState2[DashlingSessionState2["paused"] = 8] = "paused";
        DashlingSessionState2[DashlingSessionState2["missingSegmentDetected"] = 9] = "missingSegmentDetected";
        DashlingSessionState2[DashlingSessionState2["playerStallDetected"] = 10] = "playerStallDetected";
        return DashlingSessionState2;
      })(DashlingSessionState || {});
      DashlingRequestState = /* @__PURE__ */ ((DashlingRequestState2) => {
        DashlingRequestState2[DashlingRequestState2["disconnected"] = -2] = "disconnected";
        DashlingRequestState2[DashlingRequestState2["error"] = -1] = "error";
        DashlingRequestState2[DashlingRequestState2["idle"] = 0] = "idle";
        DashlingRequestState2[DashlingRequestState2["downloading"] = 1] = "downloading";
        DashlingRequestState2[DashlingRequestState2["downloaded"] = 2] = "downloaded";
        DashlingRequestState2[DashlingRequestState2["endOfStream"] = 3] = "endOfStream";
        DashlingRequestState2[DashlingRequestState2["appending"] = 4] = "appending";
        DashlingRequestState2[DashlingRequestState2["appended"] = 5] = "appended";
        DashlingRequestState2[DashlingRequestState2["aborted"] = 6] = "aborted";
        DashlingRequestState2[DashlingRequestState2["appendedButDataMissing"] = 7] = "appendedButDataMissing";
        return DashlingRequestState2;
      })(DashlingRequestState || {});
      VideoElementError = /* @__PURE__ */ ((VideoElementError2) => {
        VideoElementError2[VideoElementError2["MEDIA_ERR_ABORTED"] = 1] = "MEDIA_ERR_ABORTED";
        VideoElementError2[VideoElementError2["MEDIA_ERR_NETWORK"] = 2] = "MEDIA_ERR_NETWORK";
        VideoElementError2[VideoElementError2["MEDIA_ERR_DECODE"] = 3] = "MEDIA_ERR_DECODE";
        VideoElementError2[VideoElementError2["MEDIA_ERR_SRC_NOT_SUPPORTED"] = 4] = "MEDIA_ERR_SRC_NOT_SUPPORTED";
        VideoElementError2[VideoElementError2["MS_MEDIA_ERR_ENCRYPTED"] = 5] = "MS_MEDIA_ERR_ENCRYPTED";
        return VideoElementError2;
      })(VideoElementError || {});
    }
  });

  // dashling/RequestManager.ts
  var _requestIndex, RequestManager;
  var init_RequestManager = __esm({
    "dashling/RequestManager.ts"() {
      init_MetricSet();
      init_DashlingEnums();
      _requestIndex = 0;
      RequestManager = class {
        constructor(settings) {
          __publicField(this, "waitTimes");
          __publicField(this, "receiveTimes");
          __publicField(this, "bytesPerSeconds");
          __publicField(this, "lastErroredReq");
          __publicField(this, "_settings");
          __publicField(this, "_activeRequests");
          __publicField(this, "_activeRequestCount");
          __publicField(this, "_currentConsecutiveFailureCount");
          __publicField(this, "_maxConsecutiveErrors");
          this._settings = settings;
          this._activeRequests = /* @__PURE__ */ Object.create(null);
          this.waitTimes = new MetricSet(20);
          this.receiveTimes = new MetricSet(20);
          this.bytesPerSeconds = new MetricSet(20);
          this._activeRequestCount = 0;
          this._currentConsecutiveFailureCount = 0;
          this._maxConsecutiveErrors = this._settings.maxRetries * Math.max(this._settings.maxConcurrentRequests.audio, this._settings.maxConcurrentRequests.video);
        }
        dispose() {
          this.abortAll();
        }
        getActiveRequestCount() {
          return this._activeRequestCount;
        }
        abortAll() {
          const activeRequests = this._activeRequests;
          for (const key in activeRequests) {
            activeRequests[key].dispose();
          }
          this._activeRequests = /* @__PURE__ */ Object.create(null);
        }
        start(request) {
          if (this._settings.enableMaxRetriesCheckInRequestManager && this._currentConsecutiveFailureCount > this._maxConsecutiveErrors && !!this.lastErroredReq) {
            throw new Error("too many retries without success");
          } else {
            this._activeRequests[_requestIndex++] = request;
            this._activeRequestCount++;
            request.start({
              onBandwidthUpdate: (bytesPerSecond) => {
                this._onBandwidthUpdate(bytesPerSecond);
              },
              onComplete: (req) => {
                this._onComplete(req);
              }
            });
          }
        }
        // Observe request completion.
        _onComplete(req) {
          if (req.isCompleted()) {
            this._activeRequestCount--;
            this._currentConsecutiveFailureCount = 0;
            this.lastErroredReq = null;
            if (req.state === 2 /* downloaded */) {
              const isFromCache = req.timeAtLastByte < this._settings.requestCacheThreshold;
              if (!isFromCache) {
                this.waitTimes.append(req.timeAtFirstByte);
                this.receiveTimes.append(req.timeAtLastByte);
              }
            }
          } else {
            this._currentConsecutiveFailureCount++;
            this.lastErroredReq = this.lastErroredReq || {
              errorMessage: req.statusCode,
              httpStatus: req.httpStatus,
              correlationId: req.correlationId
            };
          }
        }
        // Observe bandwidth notifications.
        _onBandwidthUpdate(bytesPerSecond) {
          this.bytesPerSeconds.append(bytesPerSecond);
        }
      };
    }
  });

  // shims/utilities-killswitch.ts
  var KillSwitch;
  var init_utilities_killswitch = __esm({
    "shims/utilities-killswitch.ts"() {
      KillSwitch = {
        isActivated: (_id) => false,
        isActivatedAsync: (_id) => Promise.resolve(false)
      };
    }
  });

  // dashling/Request.ts
  var newRequestClassKSActivated, timingApi, HEADER_CORRELATION_ID, HEADER_ERROR_CODE, HEADER_CONSUMER_ERROR_CODE, HEADER_MSEDGE_REF, HEADER_AZURE_REF_ORIGINSHIELD, HEADER_PRETRANSCODE_SEGMENT_COUNT, MINIMUM_RESPONSE_TIME_MILLISECONDS, IS_IE, Request;
  var init_Request = __esm({
    "dashling/Request.ts"() {
      init_DashlingEnums();
      init_utilities_killswitch();
      newRequestClassKSActivated = KillSwitch.isActivated("9c4d79a0-d225-472a-9853-df7e08a3c18f");
      timingApi = typeof performance !== "undefined" && typeof performance.now === "function" ? performance : Date;
      HEADER_CORRELATION_ID = "x-correlationid";
      HEADER_ERROR_CODE = "x-errorcode";
      HEADER_CONSUMER_ERROR_CODE = "x-clienterrorcode";
      HEADER_MSEDGE_REF = "x-msedge-ref";
      HEADER_AZURE_REF_ORIGINSHIELD = "x-azure-ref-originshield";
      HEADER_PRETRANSCODE_SEGMENT_COUNT = "pretranscodesegmentcount";
      MINIMUM_RESPONSE_TIME_MILLISECONDS = 20;
      IS_IE = /(msie|trident.*rv:)/i.test(navigator.userAgent);
      Request = class {
        constructor(options, settings) {
          __publicField(this, "state");
          __publicField(this, "isAborted");
          __publicField(this, "isTimedOut");
          __publicField(this, "isUnknownError");
          __publicField(this, "qualityIndexAttempted");
          __publicField(this, "data");
          __publicField(this, "statusCode");
          __publicField(this, "httpStatus");
          __publicField(this, "bytesLoaded");
          __publicField(this, "progressEvents");
          __publicField(this, "startTime");
          __publicField(this, "timeAtFirstByte");
          __publicField(this, "timeAtLastByte");
          __publicField(this, "bytesPerMillisecond");
          __publicField(this, "correlationId");
          // Metadata needed by Stream
          __publicField(this, "requestType");
          __publicField(this, "fragmentIndex");
          __publicField(this, "qualityIndex");
          __publicField(this, "qualityId");
          __publicField(this, "clearDataAfterAppend");
          __publicField(this, "hasStreamEnded");
          __publicField(this, "requestUrl");
          // Metadata set and used by Stream/StreamController
          __publicField(this, "timeAtAppended");
          __publicField(this, "hasUpdatedBufferRate");
          // Metadata used for reporting fragment stats
          __publicField(this, "fragment");
          __publicField(this, "requestAttempt");
          __publicField(this, "_isDisposed");
          __publicField(this, "_options");
          __publicField(this, "_settings");
          __publicField(this, "_retryTimeoutId");
          __publicField(this, "_xhrType");
          __publicField(this, "_xhr");
          // OLD: Used when killswitch is activated
          __publicField(this, "_abortFn");
          // NEW: Used when killswitch is NOT activated
          __publicField(this, "_responseHeaders");
          __publicField(this, "_onComplete");
          __publicField(this, "_onBandwidthUpdate");
          __publicField(this, "_streamType");
          this._options = options;
          this._settings = settings;
          this.state = 0 /* idle */;
          this.data = null;
          this.timeAtFirstByte = -1;
          this.timeAtLastByte = -1;
          this.statusCode = "";
          this.progressEvents = [];
          this.bytesLoaded = 0;
          this.bytesPerMillisecond = 0;
          this.correlationId = "";
          this.requestType = options.requestType;
          this.fragmentIndex = options.fragmentIndex;
          this.qualityIndex = options.qualityIndex;
          this.qualityId = options.qualityId;
          this.clearDataAfterAppend = options.clearDataAfterAppend;
          this.hasUpdatedBufferRate = false;
          this.fragment = options.fragment;
          this.isAborted = false;
          this.requestUrl = "";
          this._xhrType = XMLHttpRequest;
          if (!newRequestClassKSActivated) {
            this._abortFn = null;
          }
          this._responseHeaders = null;
          this.qualityIndexAttempted = options.qualityIndexAttempted || [];
          this.qualityIndexAttempted.push(this.qualityIndex);
          this.requestAttempt = options.currentRetryCount || 0;
          this._streamType = options.streamType;
        }
        dispose() {
          if (!this._isDisposed) {
            this._isDisposed = true;
            if (!newRequestClassKSActivated) {
              if (this.state === 1 /* downloading */) {
                this.state = 6 /* aborted */;
                this.statusCode = "aborted";
                this.isAborted = true;
                if (this._abortFn) {
                  this._abortFn();
                  this._abortFn = null;
                }
                if (this._options.onError) {
                  this._options.onError(this);
                }
                this._complete();
              }
            } else {
              if (this._xhr) {
                if (this.state === 1 /* downloading */) {
                  this.state = 6 /* aborted */;
                  this.statusCode = "aborted";
                  this.isAborted = true;
                  this._xhr.abort();
                  if (this._options.onError) {
                    this._options.onError(this);
                  }
                  this._complete();
                }
                this._xhr = null;
              }
            }
            if (this._retryTimeoutId) {
              clearTimeout(this._retryTimeoutId);
              this._retryTimeoutId = null;
            }
            this._onBandwidthUpdate = this._onComplete = null;
          }
        }
        isCompleted() {
          return this.state === 2 /* downloaded */ || this.state === 3 /* endOfStream */ || this.isAborted;
        }
        start(callbacks) {
          if (!newRequestClassKSActivated) {
            this._startNew(callbacks);
          } else {
            this._startOld(callbacks);
          }
        }
        /**
         * getPreTranscodeInfo
         */
        getPreTranscodeInfo() {
          if (!newRequestClassKSActivated) {
            const headers = this._responseHeaders || {};
            return {
              enabled: !!headers[HEADER_PRETRANSCODE_SEGMENT_COUNT],
              segmentCount: Number(headers[HEADER_PRETRANSCODE_SEGMENT_COUNT]) || 0
            };
          } else {
            const xhr = this._xhr;
            const header = this._getResponseHeaders(xhr);
            return {
              enabled: !!header[HEADER_PRETRANSCODE_SEGMENT_COUNT],
              segmentCount: Number(header[HEADER_PRETRANSCODE_SEGMENT_COUNT]) || 0
            };
          }
        }
        /**
         * NEW implementation of start() when killswitch is NOT activated.
         * @see _startOld for the paired OLD implementation - keep these in sync when fixing bugs.
         */
        _startNew(callbacks) {
          this._onBandwidthUpdate = callbacks.onBandwidthUpdate;
          this._onComplete = callbacks.onComplete;
          const { url: originalUrl } = this._options;
          const settings = this._settings;
          this._responseHeaders = null;
          this._abortFn = null;
          this.requestAttempt++;
          this.isTimedOut = false;
          this.state = 1 /* downloading */;
          if (settings.getRequestParametersAsync) {
            settings.getRequestParametersAsync(originalUrl, this.requestType).then(
              (params) => this._executeRequestNew(params),
              (error) => {
                this.state = -1 /* error */;
                this.statusCode = error.code ? (
                  // Work item #2905481: Remove @typescript-eslint/no-non-null-assertion overrides
                  // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                  "getRequestParametersAsync " + error.code
                ) : "getRequestParametersAsync";
                this.httpStatus = 0;
                this.correlationId = error.correlationId;
                this._complete();
                if (this._options.onError) {
                  this._options.onError(this);
                }
              }
            );
          } else {
            let resolvedUrl = originalUrl;
            if (settings.preprocessRequest) {
              resolvedUrl = settings.preprocessRequest(originalUrl);
            }
            this._executeRequestNew({
              url: resolvedUrl,
              // Work item #2905481: Remove @typescript-eslint/no-non-null-assertion overrides
              // eslint-disable-next-line @typescript-eslint/no-non-null-assertion, @typescript-eslint/naming-convention
              headers: { spo_access_token: this._options.token }
            });
          }
        }
        /**
         * Executes the HTTP request with the given parameters.
         * Handles building the fetch request, setting up callbacks, and routing to the appropriate
         * fetch implementation (custom or default XHR).
         */
        _executeRequestNew(params) {
          const { url, headers, body, useCredentials } = params;
          const { isArrayBuffer } = this._options;
          const settings = this._settings;
          this.requestUrl = url;
          const fetchRequest = {
            originalUrl: this._options.url,
            url,
            requestType: this.requestType,
            streamType: this._streamType,
            qualityIndex: this.qualityIndex,
            qualityId: this.qualityId,
            fragmentIndex: this.fragmentIndex,
            headers: headers || {},
            body,
            useCredentials,
            timeout: settings.requestTimeout,
            isArrayBuffer: !!isArrayBuffer
          };
          const fetchCallbacks = {
            defaultFetchRequestAsync: (defaultRequest, defaultCallbacks) => {
              return this._defaultFetchRequestAsync(defaultRequest, defaultCallbacks);
            },
            setRequestStartTime: (time) => {
              this.startTime = time;
            },
            reportProgress: (bytesLoaded, timeFromStart) => {
              if (!this._isDisposed) {
                if (this.timeAtFirstByte < 0) {
                  this.timeAtFirstByte = timeFromStart;
                }
                this.progressEvents.push({
                  timeFromStart,
                  bytesLoaded
                });
                this._postProgress();
              }
            },
            registerAbort: (abort) => {
              this._abortFn = abort;
            }
          };
          if (settings.publishAPIStats) {
            settings.publishAPIStats({
              requestType: this.requestType,
              isRequestStarted: true,
              fragment: this.fragment
            });
          }
          const customFetch = settings.fetchRequestAsync;
          if (customFetch) {
            const fetchPromise = customFetch(fetchRequest, fetchCallbacks);
            fetchPromise.then(
              (response) => {
                if (!this._isDisposed) {
                  this._processResult(response);
                }
              },
              () => {
                if (!this._isDisposed) {
                  const errorResponse = {
                    data: void 0,
                    headers: {},
                    status: 0,
                    isTimedOut: false
                  };
                  this._processError(errorResponse);
                }
              }
            );
          } else {
            this._startXhrRequest(fetchRequest, fetchCallbacks);
          }
        }
        /**
         * OLD implementation of start() when killswitch is activated.
         * @see _startNew for the paired NEW implementation - keep these in sync when fixing bugs.
         */
        _startOld(callbacks) {
          this._onBandwidthUpdate = callbacks.onBandwidthUpdate;
          this._onComplete = callbacks.onComplete;
          const self = this;
          let { url: originalUrl } = self._options;
          const { isArrayBuffer } = self._options;
          const xhr = self._xhr = new self._xhrType();
          self._responseHeaders = null;
          const settings = self._settings;
          self.requestAttempt++;
          self.isTimedOut = false;
          self.state = 1 /* downloading */;
          const invokeRequest = (params) => {
            const startTime = self.startTime = timingApi.now();
            const { url, headers, body, useCredentials } = params;
            self.requestUrl = url;
            xhr.open(body ? "POST" : "GET", url, true);
            if (isArrayBuffer) {
              xhr.responseType = "arraybuffer";
            }
            if (headers) {
              for (const key of Object.keys(headers)) {
                if (headers[key]) {
                  xhr.setRequestHeader(key, headers[key]);
                }
              }
            }
            if (useCredentials) {
              xhr.withCredentials = true;
            }
            xhr.timeout = self._settings.requestTimeout;
            xhr.onreadystatechange = () => {
              if (!self._isDisposed && xhr.readyState > 0 && self.timeAtFirstByte < 0) {
                self.timeAtFirstByte = timingApi.now() - startTime;
              }
            };
            xhr.onprogress = (ev) => {
              if (!self._isDisposed) {
                self.progressEvents.push({
                  timeFromStart: timingApi.now() - startTime,
                  bytesLoaded: ev.loaded
                });
                self._postProgress();
              }
            };
            xhr.onloadend = () => {
              if (!self._isDisposed) {
                self._processResultOld();
              }
            };
            xhr.ontimeout = () => {
              if (!self._isDisposed) {
                self.isTimedOut = true;
              }
            };
            if (this._settings.publishAPIStats) {
              this._settings.publishAPIStats({
                requestType: self.requestType,
                isRequestStarted: true,
                fragment: this.fragment
              });
            }
            xhr.send(body);
          };
          if (settings.getRequestParametersAsync) {
            settings.getRequestParametersAsync(originalUrl, this.requestType).then(
              invokeRequest,
              (error) => {
                self.state = -1 /* error */;
                self.statusCode = error.code ? (
                  // Work item #2905481: Remove @typescript-eslint/no-non-null-assertion overrides
                  // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                  "getRequestParametersAsync " + error.code
                ) : "getRequestParametersAsync";
                self.httpStatus = 0;
                self.correlationId = error.correlationId;
                self._complete();
                if (self._options.onError) {
                  self._options.onError(self);
                }
              }
            );
          } else {
            if (settings.preprocessRequest) {
              originalUrl = settings.preprocessRequest(originalUrl);
            }
            invokeRequest({
              url: originalUrl,
              // Work item #2905481: Remove @typescript-eslint/no-non-null-assertion overrides
              // eslint-disable-next-line @typescript-eslint/no-non-null-assertion, @typescript-eslint/naming-convention
              headers: { spo_access_token: this._options.token }
            });
          }
        }
        /**
         * NEW implementation of _processResult when killswitch is NOT activated.
         * @see _processResultOld for the paired OLD implementation - keep these in sync when fixing bugs.
         */
        _processResult(response) {
          const progressEvents = this.progressEvents;
          const isArrayBuffer = this._options.isArrayBuffer;
          const settings = this._settings;
          this._responseHeaders = response.headers || null;
          const headers = this._responseHeaders || {};
          this._abortFn = null;
          const endTime = response.requestEndTime !== void 0 ? response.requestEndTime : timingApi.now();
          this.timeAtLastByte = endTime - this.startTime;
          this.isTimedOut = response.isTimedOut || false;
          if (settings.publishAPIStats) {
            let cdnRefIds = "";
            const isFailure = !(response.status >= 200 && response.status <= 299);
            const isCDNCacheMiss = !isFailure && headers && headers["x-cache"] === "TCP_MISS";
            const isCDNCacheHit = !isFailure && headers && (headers["x-cache"] === "TCP_HIT" || headers["x-cache"] === "TCP_REMOTE_HIT");
            const isBrowserCached = !isFailure && !isCDNCacheHit && !isCDNCacheMiss && this.timeAtLastByte < MINIMUM_RESPONSE_TIME_MILLISECONDS;
            if (isCDNCacheHit || isCDNCacheMiss) {
              cdnRefIds = headers[HEADER_MSEDGE_REF] + "||" + headers[HEADER_AZURE_REF_ORIGINSHIELD];
            }
            const isCDNEnabled = this.requestUrl.indexOf("enableCdn=1") !== -1;
            const NoEncryptionCDNPlayback = "nonencryptedplayback";
            if (this.requestUrl.indexOf("/transform/VideoProtectionKey") === -1) {
              settings.NoEncryptionCDNPlayback = headers[NoEncryptionCDNPlayback] === "1";
            }
            settings.publishAPIStats({
              requestType: this.requestType,
              isRetry: this.requestAttempt !== 1,
              isFailure,
              responseTimeMs: this.timeAtLastByte,
              isBrowserCached,
              isCDNCacheMiss,
              isCDNCacheHit,
              correlationId: headers[HEADER_CORRELATION_ID],
              cdnRefIds,
              fragment: this.fragment,
              isCDNEnabled,
              requestAttempt: this.requestAttempt,
              streamType: this._streamType
            });
          }
          if (response.status >= 200 && response.status <= 299) {
            const data = response.data;
            this.bytesLoaded = isArrayBuffer && data instanceof ArrayBuffer ? data.byteLength : typeof data === "string" ? data.length : 0;
            if (this.timeAtFirstByte < 0) {
              this.timeAtFirstByte = 0;
            }
            this._postProgress();
            if (progressEvents.length > 2) {
              const lastEvent = progressEvents[progressEvents.length - 1];
              const firstEvent = progressEvents[0];
              const timeDifference = lastEvent.timeFromStart - firstEvent.timeFromStart;
              const bytesLoaded = lastEvent.bytesLoaded - firstEvent.bytesLoaded;
              this.bytesPerMillisecond = bytesLoaded / timeDifference;
              this.timeAtFirstByte = this.timeAtLastByte - this.bytesLoaded / this.bytesPerMillisecond;
            }
            this.data = isArrayBuffer && data instanceof ArrayBuffer ? new Uint8Array(data) : data;
            this.statusCode = String(response.status);
            this.state = 2 /* downloaded */;
            if (this.timeAtLastByte > MINIMUM_RESPONSE_TIME_MILLISECONDS && settings.publishResponseMetaData) {
              const isCDNEnabled = this.requestUrl.indexOf("enableCdn=1") !== -1;
              settings.publishResponseMetaData({
                headers,
                requestType: this.requestType,
                bytesLoaded: this.bytesLoaded,
                isCDNEnabled
              });
            }
            this.correlationId = headers[HEADER_CORRELATION_ID];
            const errorCodeHeader = headers[HEADER_ERROR_CODE] || headers[HEADER_CONSUMER_ERROR_CODE];
            if (errorCodeHeader && errorCodeHeader.indexOf("EndOfStream") > -1) {
              this.hasStreamEnded = true;
            }
            this._complete();
            if (this._options.onSuccess) {
              this._options.onSuccess(this);
            }
          } else {
            this._processError(response);
          }
        }
        /**
         * NEW implementation of _processError when killswitch is NOT activated.
         * @see _processErrorOld for the paired OLD implementation - keep these in sync when fixing bugs.
         */
        _processError(response) {
          const httpStatus = response.status;
          const settings = this._settings;
          const areRetriesAvailable = this.requestAttempt < settings.maxRetries;
          const isRetriable = !this.isAborted && (httpStatus < 400 || httpStatus > 406) && areRetriesAvailable;
          this.isUnknownError = httpStatus === 0 && !this.isTimedOut;
          const delaysBetweenRetries = settings.delaysBetweenRetries;
          const shouldRetryTheSame = this.requestType === "init" || this.requestType === "manifest" || this.requestType === "key";
          if (!shouldRetryTheSame && (this.isTimedOut || this.isUnknownError) && this._settings.useOtherTracksDuringTimeouts && areRetriesAvailable) {
            this._processTerminalError(response);
          } else if (isRetriable) {
            const timeToWait = delaysBetweenRetries[this.requestAttempt - 1] || delaysBetweenRetries[delaysBetweenRetries.length - 1];
            if (this._retryTimeoutId) {
              window.clearTimeout(this._retryTimeoutId);
            }
            this._retryTimeoutId = window.setTimeout(() => {
              this.start({
                // Work item #2905481: Remove @typescript-eslint/no-non-null-assertion overrides
                // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                onBandwidthUpdate: this._onBandwidthUpdate,
                // Work item #2905481: Remove @typescript-eslint/no-non-null-assertion overrides
                // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                onComplete: this._onComplete
              });
            }, timeToWait);
          } else {
            if (settings.testConnectivity && httpStatus === 0 && !response.data && !this.isTimedOut) {
              const markDisconnected = (code) => {
                this.state = -2 /* disconnected */;
                this.statusCode = code || "disconnected";
                this.httpStatus = 0;
                this._complete();
                if (this._options.onError) {
                  this._options.onError(this);
                }
              };
              settings.testConnectivity(this.requestUrl).then(
                () => {
                  if (this._settings.checkForCorsErrors && !IS_IE && window.fetch) {
                    window.fetch(this.requestUrl, { mode: "no-cors" }).then(() => {
                      this.state = -1 /* error */;
                      this.statusCode = "cors-error";
                      this.httpStatus = 0;
                      this._complete();
                      if (this._options.onError) {
                        this._options.onError(this);
                      }
                    }).catch(() => {
                      this._processTerminalError(response);
                    });
                  } else {
                    this._processTerminalError(response);
                  }
                },
                (error) => {
                  markDisconnected(error.code);
                }
              );
            } else {
              this._processTerminalError(response);
            }
          }
        }
        /**
         * NEW implementation of _processTerminalError when killswitch is NOT activated.
         * @see _processTerminalErrorOld for the paired OLD implementation - keep these in sync when fixing bugs.
         */
        _processTerminalError(response) {
          const httpStatus = response.status;
          const headers = response.headers || {};
          const errorCodeHeader = headers[HEADER_ERROR_CODE] || headers[HEADER_CONSUMER_ERROR_CODE];
          const correlationId = headers[HEADER_CORRELATION_ID];
          if (errorCodeHeader && errorCodeHeader.indexOf("EndOfStream") > -1) {
            this.hasStreamEnded = true;
          }
          this.state = -1 /* error */;
          this.statusCode = this.isAborted ? "aborted" : this.isTimedOut ? "timeout" : this.isUnknownError ? "unknownError" : errorCodeHeader || String(httpStatus);
          this.httpStatus = httpStatus;
          this.correlationId = correlationId;
          this._complete();
          if (this._options.onError) {
            this._options.onError(this);
          }
        }
        _postProgress() {
          if (this._onBandwidthUpdate) {
            const progressEvents = this.progressEvents;
            if (progressEvents.length > 2) {
              const lastEvent = progressEvents[progressEvents.length - 1];
              const firstEvent = progressEvents[0];
              const bytesLoaded = lastEvent.bytesLoaded - firstEvent.bytesLoaded;
              if (bytesLoaded > 1e4) {
                const timeDifference = lastEvent.timeFromStart - firstEvent.timeFromStart;
                if (timeDifference > 5) {
                  this._onBandwidthUpdate(bytesLoaded * 1e3 / timeDifference);
                }
              }
            }
          }
        }
        _complete() {
          if (this._onComplete) {
            this._onComplete(this);
          }
          this._onComplete = null;
          this._onBandwidthUpdate = null;
        }
        /**
         * OLD implementation of _processResult when killswitch is activated.
         * @see _processResult for the paired NEW implementation - keep these in sync when fixing bugs.
         */
        _processResultOld() {
          const self = this;
          const xhr = self._xhr;
          const progressEvents = self.progressEvents;
          const isArrayBuffer = self._options.isArrayBuffer;
          const settings = self._settings;
          const headers = this._getResponseHeaders(xhr) || {};
          self._xhr = null;
          self.timeAtLastByte = timingApi.now() - self.startTime;
          if (settings.publishAPIStats) {
            let cdnRefIds = "";
            const isFailure = !(xhr.status >= 200 && xhr.status <= 299);
            const isCDNCacheMiss = !isFailure && headers && headers["x-cache"] === "TCP_MISS";
            const isCDNCacheHit = !isFailure && headers && (headers["x-cache"] === "TCP_HIT" || headers["x-cache"] === "TCP_REMOTE_HIT");
            const isBrowserCached = !isFailure && !isCDNCacheHit && !isCDNCacheMiss && self.timeAtLastByte < MINIMUM_RESPONSE_TIME_MILLISECONDS;
            if (isCDNCacheHit || isCDNCacheMiss) {
              cdnRefIds = headers[HEADER_MSEDGE_REF] + "||" + headers[HEADER_AZURE_REF_ORIGINSHIELD];
            }
            const isCDNEnabled = this.requestUrl.indexOf("enableCdn=1") !== -1;
            const NoEncryptionCDNPlayback = "nonencryptedplayback";
            if (this.requestUrl.indexOf("/transform/VideoProtectionKey") === -1) {
              settings.NoEncryptionCDNPlayback = headers[NoEncryptionCDNPlayback] === "1";
            }
            settings.publishAPIStats({
              requestType: this.requestType,
              isRetry: this.requestAttempt !== 1,
              isFailure,
              responseTimeMs: self.timeAtLastByte,
              isBrowserCached,
              isCDNCacheMiss,
              isCDNCacheHit,
              correlationId: headers[HEADER_CORRELATION_ID],
              cdnRefIds,
              fragment: this.fragment,
              isCDNEnabled,
              requestAttempt: this.requestAttempt,
              xhr,
              streamType: this._streamType
            });
          }
          if (xhr.status >= 200 && xhr.status <= 299) {
            self.bytesLoaded = isArrayBuffer ? xhr.response.byteLength : xhr.responseText ? xhr.responseText.length : 0;
            xhr.onreadystatechange(null);
            self._postProgress();
            if (progressEvents.length > 2) {
              const lastEvent = progressEvents[progressEvents.length - 1];
              const firstEvent = progressEvents[0];
              const timeDifference = lastEvent.timeFromStart - firstEvent.timeFromStart;
              const bytesLoaded = lastEvent.bytesLoaded - firstEvent.bytesLoaded;
              self.bytesPerMillisecond = bytesLoaded / timeDifference;
              self.timeAtFirstByte = self.timeAtLastByte - self.bytesLoaded / self.bytesPerMillisecond;
            }
            self.data = isArrayBuffer ? new Uint8Array(xhr.response) : xhr.responseText;
            self.statusCode = String(xhr.status);
            self.state = 2 /* downloaded */;
            if (self.timeAtLastByte > MINIMUM_RESPONSE_TIME_MILLISECONDS && settings.publishResponseMetaData) {
              const isCDNEnabled = this.requestUrl.indexOf("enableCdn=1") !== -1;
              settings.publishResponseMetaData({
                headers,
                requestType: this.requestType,
                bytesLoaded: self.bytesLoaded,
                isCDNEnabled
              });
            }
            self.correlationId = headers[HEADER_CORRELATION_ID];
            const errorCodeHeader = headers[HEADER_ERROR_CODE] || headers[HEADER_CONSUMER_ERROR_CODE];
            if (errorCodeHeader && errorCodeHeader.indexOf("EndOfStream") > -1) {
              self.hasStreamEnded = true;
            }
            self._complete();
            if (self._options.onSuccess) {
              self._options.onSuccess(self);
            }
          } else {
            self._processErrorOld(xhr);
          }
        }
        /**
         * OLD implementation of _processError when killswitch is activated.
         * @see _processError for the paired NEW implementation - keep these in sync when fixing bugs.
         */
        _processErrorOld(xhr) {
          const self = this;
          const httpStatus = xhr.status;
          const settings = self._settings;
          const areRetriesAvailable = self.requestAttempt < settings.maxRetries;
          const isRetriable = !self.isAborted && (httpStatus < 400 || httpStatus > 406) && areRetriesAvailable;
          self.isUnknownError = httpStatus === 0 && !self.isTimedOut;
          const delaysBetweenRetries = settings.delaysBetweenRetries;
          const shouldRetryTheSame = self.requestType === "init" || self.requestType === "manifest" || self.requestType === "key";
          if (!shouldRetryTheSame && (self.isTimedOut || self.isUnknownError) && self._settings.useOtherTracksDuringTimeouts && areRetriesAvailable) {
            self._processTerminalErrorOld(xhr);
          } else if (isRetriable) {
            const timeToWait = delaysBetweenRetries[self.requestAttempt - 1] || delaysBetweenRetries[delaysBetweenRetries.length - 1];
            if (self._retryTimeoutId) {
              window.clearTimeout(self._retryTimeoutId);
            }
            self._retryTimeoutId = window.setTimeout(() => {
              self.start({
                // Work item #2905481: Remove @typescript-eslint/no-non-null-assertion overrides
                // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                onBandwidthUpdate: self._onBandwidthUpdate,
                // Work item #2905481: Remove @typescript-eslint/no-non-null-assertion overrides
                // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                onComplete: self._onComplete
              });
            }, timeToWait);
          } else {
            const response = self._options.isArrayBuffer ? xhr.response : xhr.responseText;
            if (settings.testConnectivity && httpStatus === 0 && !response && !self.isTimedOut) {
              const markDisconnected = (code) => {
                self.state = -2 /* disconnected */;
                self.statusCode = code || "disconnected";
                self.httpStatus = 0;
                self._complete();
                if (self._options.onError) {
                  self._options.onError(self);
                }
              };
              settings.testConnectivity(self.requestUrl).then(
                () => {
                  if (self._settings.checkForCorsErrors && !IS_IE && window.fetch) {
                    window.fetch(self.requestUrl, { mode: "no-cors" }).then(() => {
                      self.state = -1 /* error */;
                      self.statusCode = "cors-error";
                      self.httpStatus = 0;
                      self._complete();
                      if (self._options.onError) {
                        self._options.onError(self);
                      }
                    }).catch(() => {
                      self._processTerminalErrorOld(xhr);
                    });
                  } else {
                    self._processTerminalErrorOld(xhr);
                  }
                },
                (error) => {
                  markDisconnected(error.code);
                }
              );
            } else {
              self._processTerminalErrorOld(xhr);
            }
          }
        }
        /**
         * OLD implementation of _processTerminalError when killswitch is activated.
         * @see _processTerminalError for the paired NEW implementation - keep these in sync when fixing bugs.
         */
        _processTerminalErrorOld(xhr) {
          const self = this;
          const httpStatus = xhr.status;
          const headers = this._getResponseHeaders(xhr);
          const errorCodeHeader = headers[HEADER_ERROR_CODE] || headers[HEADER_CONSUMER_ERROR_CODE];
          const correlationId = headers[HEADER_CORRELATION_ID];
          if (errorCodeHeader && errorCodeHeader.indexOf("EndOfStream") > -1) {
            self.hasStreamEnded = true;
          }
          self.state = -1 /* error */;
          self.statusCode = self.isAborted ? "aborted" : self.isTimedOut ? "timeout" : self.isUnknownError ? "unknownError" : errorCodeHeader || String(httpStatus);
          self.httpStatus = httpStatus;
          self.correlationId = correlationId;
          self._complete();
          if (self._options.onError) {
            self._options.onError(self);
          }
        }
        /**
         * Direct XMLHttpRequest implementation with synchronous callbacks for backward compatibility.
         * Used when no custom fetchRequestAsync is provided.
         */
        _startXhrRequest(request, callbacks) {
          this._executeXhrRequest(request, callbacks, (response) => {
            if (!this._isDisposed) {
              this._processResult(response);
            }
          });
        }
        _defaultFetchRequestAsync(request, callbacks) {
          return new Promise((resolve) => {
            this._executeXhrRequest(request, callbacks, resolve);
          });
        }
        /**
         * Common XMLHttpRequest execution logic.
         * @param request - Request parameters
         * @param callbacks - Progress and abort callbacks
         * @param onComplete - Called when request completes (synchronously in xhr.onloadend)
         */
        _executeXhrRequest(request, callbacks, onComplete) {
          const xhr = new this._xhrType();
          const { url, headers, body, useCredentials, timeout, isArrayBuffer } = request;
          const startTime = timingApi.now();
          callbacks.setRequestStartTime(startTime);
          xhr.open(body ? "POST" : "GET", url, true);
          if (isArrayBuffer) {
            xhr.responseType = "arraybuffer";
          }
          if (headers) {
            for (const key of Object.keys(headers)) {
              if (headers[key]) {
                xhr.setRequestHeader(key, headers[key]);
              }
            }
          }
          if (useCredentials) {
            xhr.withCredentials = true;
          }
          xhr.timeout = timeout;
          callbacks.registerAbort(() => xhr.abort());
          xhr.onreadystatechange = () => {
            if (!this._isDisposed && xhr.readyState > 0 && this.timeAtFirstByte < 0) {
              this.timeAtFirstByte = timingApi.now() - startTime;
            }
          };
          xhr.onprogress = (ev) => {
            if (!this._isDisposed) {
              const timeFromStart = timingApi.now() - startTime;
              callbacks.reportProgress(ev.loaded, timeFromStart);
            }
          };
          let isTimedOut = false;
          xhr.ontimeout = () => {
            isTimedOut = true;
          };
          xhr.onloadend = () => {
            const requestEndTime = timingApi.now();
            const responseHeaders = this._getResponseHeaders(xhr);
            const response = {
              data: isArrayBuffer ? xhr.response : xhr.responseText,
              headers: responseHeaders,
              status: xhr.status,
              isTimedOut,
              requestEndTime
            };
            onComplete(response);
          };
          xhr.send(body);
        }
        /**
         * Parses and returns response headers from the XHR.
         *
         * Caching behavior differs between OLD and NEW paths:
         * - OLD path (killswitch activated): Headers are cached in _responseHeaders for reuse
         *   since getPreTranscodeInfo() may call this method later.
         * - NEW path (killswitch NOT activated): No caching is done here because headers are
         *   stored in _responseHeaders directly from the IFetchRequestResponse. This method
         *   is only called once per XHR in _executeXhrRequest, so caching is unnecessary.
         */
        _getResponseHeaders(xhr) {
          let responseHeaders = this._responseHeaders;
          if (!responseHeaders) {
            responseHeaders = {};
            if (newRequestClassKSActivated) {
              this._responseHeaders = responseHeaders;
            }
            try {
              for (const headerLine of xhr.getAllResponseHeaders().split("\r\n")) {
                const index = headerLine.indexOf(":");
                if (index) {
                  responseHeaders[headerLine.slice(0, index)] = headerLine.slice(index + 1).trim();
                }
              }
            } catch (e) {
            }
          }
          return responseHeaders;
        }
      };
    }
  });

  // dashling/Utilities.ts
  function log(message, settings) {
    if (!settings || settings.logToConsole) {
      console.log(message);
    }
  }
  function getVideoError(videoElement) {
    const videoError = videoElement.error;
    return videoError ? VideoElementError[videoError.code] || String(videoError.code) : "";
  }
  function hexStringToArrayBuffer(hexstr = "") {
    const hexString = hexstr;
    let noPrefix = hexString.substr(2);
    if (hexString.length % 2 !== 0) {
      noPrefix = "0" + noPrefix;
    }
    const arrayBuffer = new Uint8Array(noPrefix.length / 2);
    for (let idx = 0; idx < noPrefix.length; idx += 2) {
      const byteValue = parseInt(noPrefix.substr(idx, 2), 16);
      if (isNaN(byteValue)) {
        throw new Error("Invalid hexString");
      }
      arrayBuffer[idx / 2] = byteValue;
    }
    return arrayBuffer;
  }
  var init_Utilities = __esm({
    "dashling/Utilities.ts"() {
      init_DashlingEnums();
      if (typeof Object.values !== "function") {
        Object.values = (o) => {
          return Object.keys(o).map((item) => {
            return o[item];
          });
        };
      }
    }
  });

  // dashling/Storage.ts
  var STREAM_STORAGE_PREFIX, BANDWIDTH_LOCAL_STORAGE_KEY, Storage;
  var init_Storage = __esm({
    "dashling/Storage.ts"() {
      STREAM_STORAGE_PREFIX = "Dashling.Stream.";
      BANDWIDTH_LOCAL_STORAGE_KEY = "bytesPerSecond";
      Storage = class {
        constructor(prefix, useSessionStorage) {
          __publicField(this, "_prefix");
          __publicField(this, "_useSessionStorage");
          this._prefix = prefix || "";
          this._useSessionStorage = !!useSessionStorage;
        }
        getItem(key, defaultValue) {
          const fullKey = this._prefix + key;
          try {
            const storage = this._useSessionStorage ? window.sessionStorage : window.localStorage;
            const value = storage.getItem(fullKey);
            if (value !== null) {
              return value;
            }
          } catch (e) {
          }
          return defaultValue;
        }
        setItem(key, value) {
          key = this._prefix + key;
          try {
            if (this._useSessionStorage) {
              window.sessionStorage.setItem(key, value);
            } else {
              window.localStorage.setItem(key, value);
            }
          } catch (e) {
          }
        }
      };
    }
  });

  // dashling/Decryptor.ts
  function getDecryptorErrorString(error, settings) {
    if (settings && settings.isDecryptionErrorsInvestigationEnabled && error && error.details) {
      return JSON.stringify(error.details, ["code", "message", "name", "stack", "error"]);
    } else {
      return error.details && error.details.message || "";
    }
  }
  function hasCryptoSupport() {
    const windowRef = window;
    return !!(windowRef.crypto || windowRef.msCrypto);
  }
  var timingApi2, AES_ENVELOPE_SCHEME_ID, ENCRYPTION_ALGORITHM_NAME, Decryptor;
  var init_Decryptor = __esm({
    "dashling/Decryptor.ts"() {
      init_RequestManager();
      init_Request();
      init_EventGroup();
      init_DashlingEnums();
      timingApi2 = typeof performance !== "undefined" && typeof performance.now === "function" ? performance : Date;
      AES_ENVELOPE_SCHEME_ID = "urn:mpeg:dash:sea:aes128-cbc:2013";
      ENCRYPTION_ALGORITHM_NAME = "aes-cbc";
      Decryptor = class {
        constructor(settings) {
          __publicField(this, "state", 0 /* IDLE */);
          __publicField(this, "_webCryptor");
          __publicField(this, "_requestManager");
          __publicField(this, "_settings");
          __publicField(this, "_isDisposed", false);
          __publicField(this, "_keyInfo", []);
          __publicField(this, "_events");
          __publicField(this, "_pendingDecryptOperations", []);
          const windowRef = window;
          const crypto = windowRef.crypto || windowRef.msCrypto;
          if (crypto) {
            this._webCryptor = crypto.subtle || crypto.webkitSubtle;
          } else {
            throw new Error("no crypto support");
          }
          this._settings = settings;
          this._requestManager = new RequestManager(settings);
          this._events = new EventGroup(this);
        }
        dispose() {
          if (!this._isDisposed) {
            this._isDisposed = true;
            this._events.dispose();
            this._requestManager.dispose();
            this._pendingDecryptOperations = [];
          }
        }
        // initialize webcrypto with contentProtection Info.
        init(contentProtection, onSuccess, onFailure) {
          if (contentProtection.schemeIdUri !== AES_ENVELOPE_SCHEME_ID) {
            throw new Error(`unknown encryption scheme ${contentProtection.schemeIdUri}`);
          }
          const self = this;
          const createImportKey = (protectionKey) => {
            if (!this._isDisposed) {
              self._events.raise("sessionStateChange", {
                state: 3 /* aeskeyfetched */
              });
              const keyOperation = this._webCryptor.importKey(
                "raw",
                new Uint8Array(protectionKey),
                ENCRYPTION_ALGORITHM_NAME,
                false,
                ["decrypt"]
              );
              const keyOperationSuccess = (importedKey) => {
                importedKey = keyOperation.result || importedKey;
                onSuccess(importedKey, contentProtection);
              };
              const keyOperationFailure = (err) => {
                onFailure({ step: "init", details: err });
              };
              if ("oncomplete" in keyOperation) {
                const ieKeyOperation = keyOperation;
                ieKeyOperation.oncomplete = keyOperationSuccess;
                ieKeyOperation.onerror = keyOperationFailure;
              } else {
                keyOperation.then(
                  (importedKey) => {
                    keyOperationSuccess(importedKey);
                  },
                  (err) => {
                    keyOperationFailure(err);
                  }
                );
              }
            }
          };
          const onParallelProtectionKeyRequestFailed = () => {
            if (!this._isDisposed) {
              callKeyFetch();
            }
          };
          const _onSuccess = (completedRequest) => {
            createImportKey(completedRequest.data);
          };
          const _onFailure = (failedRequest) => {
            if (!this._isDisposed) {
              onFailure({ step: "keyfetch", request: failedRequest });
            }
          };
          const callKeyFetch = () => {
            const request = new Request(
              {
                url: contentProtection.keyUri,
                requestType: "key",
                isArrayBuffer: true,
                onSuccess: _onSuccess,
                onError: _onFailure,
                token: this._settings.keyToken
              },
              this._settings
            );
            this._requestManager.start(request);
          };
          if (this._settings.getKeyAsync) {
            this._settings.getKeyAsync(createImportKey, onParallelProtectionKeyRequestFailed);
          } else {
            callKeyFetch();
          }
        }
        decrypt(data, importedKey, iv, onSuccess, onFailure) {
          const startTime = timingApi2.now();
          const algorithm = { name: ENCRYPTION_ALGORITHM_NAME, iv };
          const keyOperation = this._webCryptor.decrypt(
            algorithm,
            importedKey,
            new Uint8Array(data)
          );
          const keyOperationSuccess = (decryptedData) => {
            if (!this._isDisposed) {
              decryptedData = keyOperation.result || decryptedData;
              this._publishDecryptionTime(timingApi2.now() - startTime);
              onSuccess(decryptedData);
            }
          };
          const keyOperationFailure = (err) => {
            if (!this._isDisposed) {
              this._publishDecryptionTime(timingApi2.now() - startTime);
              onFailure({ step: "decryption", details: err });
            }
          };
          if ("oncomplete" in keyOperation) {
            const ieKeyOperation = keyOperation;
            ieKeyOperation.oncomplete = keyOperationSuccess;
            ieKeyOperation.onerror = keyOperationFailure;
            ieKeyOperation.onabort = keyOperationFailure;
          } else {
            keyOperation.then(
              (decryptedData) => {
                keyOperationSuccess(decryptedData);
              },
              (err) => {
                keyOperationFailure(err);
              }
            );
          }
        }
        // initialize webcrypto with contentProtection Info.
        initV2(contentProtection, onFailure) {
          if (contentProtection.schemeIdUri !== AES_ENVELOPE_SCHEME_ID) {
            throw new Error(`unknown encryption scheme ${contentProtection.schemeIdUri}`);
          }
          const createImportKey = (protectionKey) => {
            if (!this._isDisposed) {
              this.state = 1 /* KEY_FETCHED */;
              this._events.raise("sessionStateChange", {
                state: 3 /* aeskeyfetched */
              });
              const keyOperation = this._webCryptor.importKey(
                "raw",
                new Uint8Array(protectionKey),
                ENCRYPTION_ALGORITHM_NAME,
                false,
                ["decrypt"]
              );
              const keyOperationSuccess = (importedKey) => {
                importedKey = keyOperation.result || importedKey;
                this._keyInfo.push({ contentProtection, importedKey });
                this.state = 2 /* CRYPTO_INITIALIZED */;
                this._decryptPendingData();
              };
              const keyOperationFailure = (err) => {
                onFailure({ step: "init", details: err });
                this.state = 3 /* ERRORED */;
              };
              if ("oncomplete" in keyOperation) {
                const ieKeyOperation = keyOperation;
                ieKeyOperation.oncomplete = keyOperationSuccess;
                ieKeyOperation.onerror = keyOperationFailure;
              } else {
                keyOperation.then(
                  (importedKey) => {
                    keyOperationSuccess(importedKey);
                  },
                  (err) => {
                    keyOperationFailure(err);
                  }
                );
              }
            }
          };
          const onParallelProtectionKeyRequestFailed = () => {
            if (!this._isDisposed) {
              callKeyFetch();
            }
          };
          const _onSuccess = (completedRequest) => {
            createImportKey(completedRequest.data);
          };
          const _onFailure = (failedRequest) => {
            if (!this._isDisposed) {
              onFailure({ step: "keyfetch", request: failedRequest });
              this.state = 3 /* ERRORED */;
            }
          };
          const callKeyFetch = () => {
            const request = new Request(
              {
                url: contentProtection.keyUri,
                requestType: "key",
                isArrayBuffer: true,
                onSuccess: _onSuccess,
                onError: _onFailure,
                token: this._settings.keyToken
              },
              this._settings
            );
            this._requestManager.start(request);
          };
          if (this._settings.getKeyAsync) {
            this._settings.getKeyAsync(createImportKey, onParallelProtectionKeyRequestFailed);
          } else {
            callKeyFetch();
          }
        }
        decryptV2(data, contentProtection, iv, onSuccess, onFailure) {
          if (this.state === 2 /* CRYPTO_INITIALIZED */) {
            this._decrypt(data, contentProtection, iv, onSuccess, onFailure);
          } else {
            this._pendingDecryptOperations.push({
              // Work Item #2905560: Remove cast of Uint8Array as ArrayBuffer
              data,
              iv,
              contentProtection,
              onFailure,
              onSuccess
            });
          }
        }
        _decryptPendingData() {
          this._pendingDecryptOperations.forEach((val) => {
            this._decrypt(val.data, val.contentProtection, val.iv, val.onSuccess, val.onFailure);
          });
          this._pendingDecryptOperations = [];
        }
        _decrypt(data, contentProtection, iv, onSuccess, onFailure) {
          const startTime = timingApi2.now();
          const algorithm = { name: ENCRYPTION_ALGORITHM_NAME, iv };
          const importedKey = this._keyInfo.length > 0 ? this._keyInfo[0].importedKey : null;
          if (!importedKey) {
            throw new Error("_decryptInternal next called before fetching imported key");
          }
          const keyOperation = this._webCryptor.decrypt(
            algorithm,
            importedKey,
            new Uint8Array(data)
          );
          const keyOperationSuccess = (decryptedData) => {
            if (!this._isDisposed) {
              decryptedData = keyOperation.result || decryptedData;
              this._publishDecryptionTime(timingApi2.now() - startTime);
              onSuccess(decryptedData);
            }
          };
          const keyOperationFailure = (err) => {
            if (!this._isDisposed) {
              this._publishDecryptionTime(timingApi2.now() - startTime);
              onFailure({ step: "decryption", details: err });
            }
          };
          if ("oncomplete" in keyOperation) {
            const ieKeyOperation = keyOperation;
            ieKeyOperation.oncomplete = keyOperationSuccess;
            ieKeyOperation.onerror = keyOperationFailure;
            ieKeyOperation.onabort = keyOperationFailure;
          } else {
            keyOperation.then(
              (decryptedData) => {
                keyOperationSuccess(decryptedData);
              },
              (err) => {
                keyOperationFailure(err);
              }
            );
          }
        }
        _publishDecryptionTime(decryptionTime) {
          if (this._settings.publishOperationStats) {
            this._settings.publishOperationStats({
              operationName: "decryptionTime",
              processingTimeMs: decryptionTime
            });
          }
        }
      };
    }
  });

  // dashling/utils/selectQuality.ts
  function createDefaultDownloadEstimator(bandwidth, qualities, segmentDuration) {
    if (bandwidth === 0) {
      throw new Error("Need to pass a non-zero bandwidth");
    }
    return (qualityIndex) => {
      const quality = qualities[qualityIndex];
      const qualityBandwidthBytes = quality.bandwidth / BITS_PER_BYTE;
      const totalBytes = qualityBandwidthBytes * segmentDuration;
      return totalBytes / bandwidth;
    };
  }
  function selectQuality(bandwidth, qualities, segmentDuration, maxQualityIndex, estimateDownloadSeconds) {
    if (qualities.length === 0) {
      throw new Error("Need to pass at least one quality");
    }
    if (bandwidth === 0) {
      throw new Error("Need to pass a non-zero bandwidth");
    }
    const highestAvailableQuality = qualities.length - 1;
    const maxQuality = maxQualityIndex !== void 0 ? Math.min(highestAvailableQuality, maxQualityIndex) : highestAvailableQuality;
    const averageWaitPerSegment = segmentDuration * AVERAGE_WAIT_TIME_MULTIPLIER;
    const estimator = estimateDownloadSeconds || createDefaultDownloadEstimator(bandwidth, qualities, segmentDuration);
    let targetQuality = 0;
    for (let qualityIndex = 0; qualityIndex <= maxQuality; qualityIndex++) {
      const estimatedDownloadTime = estimator(qualityIndex, 0);
      if (estimatedDownloadTime + averageWaitPerSegment < segmentDuration) {
        targetQuality = qualityIndex;
      }
    }
    return targetQuality;
  }
  var BITS_PER_BYTE, AVERAGE_WAIT_TIME_MULTIPLIER;
  var init_selectQuality = __esm({
    "dashling/utils/selectQuality.ts"() {
      BITS_PER_BYTE = 8;
      AVERAGE_WAIT_TIME_MULTIPLIER = 0.4;
    }
  });

  // dashling/Stream.ts
  var qualityHelperKSActivated, AUDIO_STREAM, timingApi3, Stream;
  var init_Stream = __esm({
    "dashling/Stream.ts"() {
      init_RequestManager();
      init_Request();
      init_EventGroup();
      init_Utilities();
      init_Async();
      init_MetricSet();
      init_Storage();
      init_DashlingEnums();
      init_Decryptor();
      init_selectQuality();
      init_utilities_killswitch();
      qualityHelperKSActivated = KillSwitch.isActivated("b006ffe2-1eb9-4750-acb5-a106eb19ff13");
      AUDIO_STREAM = "audio";
      timingApi3 = typeof performance !== "undefined" && typeof performance.now === "function" ? performance : Date;
      Stream = class {
        constructor(streamInfo, mediaSource, videoElement, settings, decryptor) {
          __publicField(this, "bufferRate");
          __publicField(this, "fragments");
          __publicField(this, "requestManager");
          __publicField(this, "streamType");
          __publicField(this, "qualityIndex");
          __publicField(this, "_appendLength");
          __publicField(this, "_appendTimeoutId");
          __publicField(this, "_async");
          __publicField(this, "_buffer");
          __publicField(this, "_events");
          __publicField(this, "_initRequestManager");
          __publicField(this, "_initSegments");
          __publicField(this, "_isAppending");
          __publicField(this, "_isDisposed");
          __publicField(this, "_manifest");
          __publicField(this, "_mediaSource");
          __publicField(this, "_settings");
          __publicField(this, "_startTime");
          __publicField(this, "_storage");
          __publicField(this, "_streamInfo");
          __publicField(this, "_videoElement");
          __publicField(this, "_decryptor");
          __publicField(this, "_videoSegmentsDownloadCount");
          const manifest = settings.manifest;
          const streamType = streamInfo.streamType;
          this._events = new EventGroup(this);
          this._async = new Async(this);
          this._storage = new Storage(STREAM_STORAGE_PREFIX);
          this.streamType = streamType;
          this.qualityIndex = Math.max(
            0,
            Math.min(streamInfo.qualities.length - 1, settings.targetQuality[streamType])
          );
          this.bufferRate = new MetricSet(5);
          this._startTime = timingApi3.now();
          this._appendLength = 0;
          this._appendTimeoutId = 0;
          this._initRequestManager = new RequestManager(settings);
          this.requestManager = new RequestManager(settings);
          this._mediaSource = mediaSource;
          this._videoElement = videoElement;
          this._settings = settings;
          this._manifest = manifest;
          this._streamInfo = streamInfo;
          this._buffer = null;
          this._initSegments = [];
          this._isAppending = false;
          this._isDisposed = false;
          this._decryptor = decryptor;
          this._videoSegmentsDownloadCount = 0;
          const fragments = streamInfo.timeline.map((entry, i) => {
            return {
              state: 0 /* idle */,
              qualityIndex: -1,
              qualityId: "",
              requestType: "media",
              fragmentIndex: i,
              time: entry,
              activeRequest: null,
              requests: []
            };
          });
          this.fragments = fragments;
        }
        dispose() {
          if (!this._isDisposed) {
            this._isDisposed = true;
            this._events.dispose();
            this._async.dispose();
            this.requestManager.dispose();
            this._initRequestManager.dispose();
          }
        }
        /**
         * Switches to a different stream while reusing the existing SourceBuffer.
         * This is more efficient and avoids SourceBuffer limit issues.
         * The caller is responsible for ensuring the new stream is compatible with the existing SourceBuffer
         * (same mimeType and codecs).
         * @param streamInfo - The new stream info to switch to
         * @param onReady - Optional callback invoked when buffer clearing is complete and ready for new data.
         *                  Not called if the switch fails - an error event is raised instead.
         */
        switchStream(streamInfo, onReady) {
          const savedState = this._saveStreamState();
          this._applyNewStreamInfo(streamInfo);
          this._clearBufferWithCallback(
            // Success callback: unblock appends and notify caller
            () => {
              this._isAppending = false;
              if (onReady) {
                onReady();
              }
            },
            // Error callback: revert state and raise error event
            (error) => {
              this._restoreStreamState(savedState);
              this._events.raise("sessionStateChange", {
                state: -1 /* error */,
                errorType: "streamSwitchFailed",
                errorMessage: `Failed to clear buffer during stream switch: ${error}`
              });
            }
          );
        }
        initialize() {
          const bufferType = this._streamInfo.mimeType + ";codecs=" + this._streamInfo.codecs;
          const events = this._events;
          if (!this._buffer) {
            try {
              log("Creating " + bufferType + " buffer", this._settings);
              const buffer = this._buffer = this._mediaSource.addSourceBuffer(bufferType);
              events.on(buffer, "error", (e) => {
                events.raise("sessionStateChange", {
                  state: -1 /* error */,
                  errorType: "sourceBufferError",
                  errorMessage: `type=${bufferType} error=${e}`
                });
              });
            } catch (e) {
              events.raise("sessionStateChange", {
                state: -1 /* error */,
                errorType: "sourceBufferInit",
                errorMessage: `type=${bufferType} error=${e}`
              });
            }
          }
        }
        abortAll() {
          this.requestManager.abortAll();
        }
        clearBuffer() {
          this._async.clearTimeout(this._appendTimeoutId);
          this._isAppending = false;
          this.abortAll();
          try {
            this._buffer.remove(0, this._videoElement.duration);
          } catch (e) {
          }
          for (const fragment of this.fragments) {
            if (fragment.state !== 2 /* downloaded */ || this.streamType === AUDIO_STREAM && this._settings.flushBufferredDataDuringStreamReset) {
              fragment.state = 0 /* idle */;
            }
          }
        }
        canAppend(fragmentIndex) {
          const fragment = this.fragments[fragmentIndex];
          const initSegment = fragment && this._initSegments[fragment.qualityIndex];
          return !!(fragment && fragment.state === 2 /* downloaded */ && initSegment && initSegment.state >= 2 /* downloaded */);
        }
        isAppended(fragmentIndex) {
          const fragment = this.fragments[fragmentIndex];
          return !!(fragment && (fragment.state === 5 /* appended */ || fragment.state === 7 /* appendedButDataMissing */ || fragment.state === 3 /* endOfStream */));
        }
        append(fragmentIndex, onComplete) {
          const self = this;
          const fragments = self.fragments;
          const fragment = fragments[fragmentIndex];
          const fragmentsToAppend = [];
          const buffer = self._buffer;
          const missingSegmentThreshold = self._settings.missingSegmentThreshold;
          if (!self._isAppending && fragment && fragment.state === 2 /* downloaded */) {
            self._isAppending = true;
            fragment.state = 4 /* appending */;
            fragmentsToAppend.push(self._initSegments[fragment.qualityIndex]);
            fragmentsToAppend.push(fragment.activeRequest);
            _appendNextEntry();
          } else if (fragment && fragment.state === 3 /* endOfStream */) {
            onComplete(fragment);
          }
          function _appendNextEntry() {
            if (!self._isDisposed) {
              if (buffer.updating) {
                self._appendTimeoutId = self._async.setTimeout(_appendNextEntry, 10);
              } else {
                if (fragmentsToAppend.length) {
                  const request = fragmentsToAppend[0];
                  self._events.on(buffer, "updateend", _onAppendComplete);
                  try {
                    log2("started", request);
                    buffer.appendBuffer(request.data);
                  } catch (e) {
                    const exception = e;
                    if (exception.code === DOMException.QUOTA_EXCEEDED_ERR || exception.code === DOMException.INVALID_STATE_ERR) {
                      log(
                        `Append failed due to exception with code ${exception.code}; trying again momentarily`
                      );
                      self._events.off(buffer);
                      self._appendTimeoutId = setTimeout(_appendNextEntry, 500);
                    } else {
                      _onAppendError("sourceBufferAppendException", e);
                    }
                  }
                } else {
                  self._appendTimeoutId = self._async.setTimeout(() => {
                    if (!self._isDisposed) {
                      const isEndOfStream = fragment.activeRequest && fragment.activeRequest.hasStreamEnded;
                      fragment.state = isEndOfStream ? 3 /* endOfStream */ : 5 /* appended */;
                      self._isAppending = false;
                      const index = fragmentIndex - fragments.length;
                      const isMissing = self.isMissing(fragmentIndex, self._videoElement.currentTime);
                      if (isMissing && index < missingSegmentThreshold) {
                        if (self._settings.checkForPlaybackStallsOnDemand) {
                          fragment.state = 7 /* appendedButDataMissing */;
                          self._events.raise("sessionStateChange", {
                            state: 9 /* missingSegmentDetected */
                          });
                          onComplete(fragment);
                        } else {
                          _onAppendError(
                            "sourceBufferAppendMissing",
                            `Buffer missing ${self._streamInfo.mimeType} fragment at end-relative index ${index}`
                          );
                        }
                      } else {
                        if (isMissing) {
                          fragment.state = 3 /* endOfStream */;
                        }
                        const timeSinceStart = (timingApi3.now() - self._startTime) / 1e3;
                        self._appendLength += fragment.time.lengthSeconds;
                        self.bufferRate.append(self._appendLength / timeSinceStart);
                        onComplete(fragment);
                      }
                    }
                  }, 100);
                }
              }
            }
          }
          function log2(state, req) {
            log(
              `Append ${state}: ${self.streamType} ${req.qualityId} ${req.requestType} ${req.fragmentIndex !== void 0 ? `index ${req.fragmentIndex}` : ""}`,
              self._settings
            );
          }
          function _onAppendComplete() {
            if (!self._isDisposed) {
              const request = fragmentsToAppend[0];
              self._events.off(buffer);
              request.timeAtAppended = timingApi3.now() - request.startTime;
              request.state = 5 /* appended */;
              if (request.clearDataAfterAppend) {
                request.data = null;
              }
              log2("complete", request);
              fragmentsToAppend.shift();
              _appendNextEntry();
            }
          }
          function _onAppendError(errorType, errorMessage) {
            errorMessage = errorMessage || "";
            const statusCode = `error=${errorMessage} (quality=${fragment.qualityId + (fragmentIndex !== void 0 ? ` index=${fragmentIndex}` : "")})`;
            fragment.state = -1 /* error */;
            self._isAppending = false;
            log("Append exception: " + statusCode);
            self._events.raise("sessionStateChange", {
              state: -1 /* error */,
              errorType,
              errorMessage: statusCode
            });
          }
        }
        getBufferRate() {
          return this.bufferRate.average || 0;
        }
        getActiveRequestCount() {
          return this.requestManager.getActiveRequestCount();
        }
        getAvgBandwidthInBps() {
          return this.requestManager.bytesPerSeconds.average * 8;
        }
        getRequestStaggerTimeMs() {
          return Math.round(
            this._estimateDownloadSeconds(this.qualityIndex) * 1e3 * this._settings.requestStaggerTimeMultiple
          );
        }
        isMissing(fragmentIndex, currentTime) {
          const fragment = this.fragments[fragmentIndex];
          return fragment.state === 5 /* appended */ && !this.isBuffered(fragmentIndex, currentTime);
        }
        getFragmentByTimeSeconds(timeInSec) {
          return this.fragments.find((value) => {
            return value.time.startSeconds <= timeInSec && value.time.lengthSeconds + value.time.startSeconds > timeInSec;
          });
        }
        getNextFragmentAfterTimeSeconds(timeInSec) {
          return this.fragments.find((value) => {
            return value.time.startSeconds > timeInSec;
          });
        }
        getLastSegmentDuration() {
          return this.fragments[this.fragments.length - 1].time.lengthSeconds;
        }
        isBuffered(fragmentIndex, currentTime) {
          const fragment = this.fragments[fragmentIndex];
          if (fragment) {
            const bufferRanges = this._buffer.buffered;
            const fragmentTime = fragment.time;
            const { startSeconds, lengthSeconds } = fragmentTime;
            const atStart = startSeconds < 0.3;
            const atEnd = startSeconds + lengthSeconds + 0.3 >= this._manifest.mediaDuration;
            const safeStartTime = Math.max(currentTime, startSeconds + (atStart ? 0.8 : 0.15));
            const safeEndTime = startSeconds + lengthSeconds - (atEnd ? 0.8 : 0.15);
            try {
              for (let bufferedIndex = 0; bufferedIndex < bufferRanges.length; bufferedIndex++) {
                if (bufferRanges.start(bufferedIndex) <= safeStartTime && bufferRanges.end(bufferedIndex) >= safeEndTime) {
                  return true;
                }
              }
            } catch (e) {
              return true;
            }
          }
          return false;
        }
        canLoad(fragmentIndex) {
          return this.fragments[fragmentIndex].state <= 0 /* idle */;
        }
        load(fragmentIndex, onFragmentAvailable, qualityIndexTried, qualityIndexToTry, currentRetryCount) {
          const self = this;
          const fragments = self.fragments;
          const fragment = fragments[fragmentIndex];
          const requestType = "media";
          const markEndOfStream = (offset) => {
            for (let i = fragmentIndex + offset, len = fragments.length; i < len; i++) {
              fragments[i].state = 3 /* endOfStream */;
            }
          };
          const _onSuccess = (request) => {
            if (!self._isDisposed) {
              if (self.streamType === "video" && request.requestType === "media") {
                self._videoSegmentsDownloadCount++;
              }
              this._decryptResponseIfNeeded(
                request,
                () => {
                  fragment.state = 2 /* downloaded */;
                  if (request.hasStreamEnded) {
                    markEndOfStream(1);
                  }
                  const timeDownloading = Math.round(request.timeAtLastByte - request.timeAtFirstByte);
                  const timeWaiting = request.timeAtLastByte - timeDownloading;
                  log(
                    `Download complete: ${request.qualityId} ${request.requestType} index: ${request.fragmentIndex} waiting: ${timeWaiting}ms receiving: ${timeDownloading}`,
                    self._settings
                  );
                  onFragmentAvailable();
                },
                (err) => {
                  _onDecryptionError(err);
                }
              );
            }
          };
          const _onDecryptionError = (decryptionError) => {
            self._events.raise("sessionStateChange", {
              state: -1 /* error */,
              errorType: "segmentDecryptionError",
              // Work item #2905481: Remove @typescript-eslint/no-non-null-assertion overrides
              // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
              errorMessage: getDecryptorErrorString(decryptionError, this._settings)
            });
          };
          const _onRequestError = (request) => {
            if (!self._isDisposed) {
              if (request.state === -2 /* disconnected */) {
                fragment.state = 0 /* idle */;
                fragment.activeRequest = null;
                fragment.requests = [];
                self._events.raise("sessionStateChange", {
                  state: -2 /* disconnected */,
                  errorType: "mediaSegmentDownload",
                  errorMessage: request.statusCode,
                  httpStatus: request.httpStatus,
                  correlationId: request.correlationId
                });
              } else if ((request.isTimedOut || request.isUnknownError) && request.requestAttempt < self._settings.maxRetries) {
                const triedQualities = request.qualityIndexAttempted;
                if (triedQualities && triedQualities.length > 0) {
                  const newIndex = self._getNextQualityToTry(triedQualities);
                  fragment.qualityIndex = newIndex >= 0 ? newIndex : fragment.qualityIndex;
                }
                fragment.state = 0 /* idle */;
                self.load(
                  fragmentIndex,
                  onFragmentAvailable,
                  triedQualities,
                  fragment.qualityIndex,
                  request.requestAttempt
                );
              } else if (!request.isAborted) {
                fragment.state = -1 /* error */;
                if (request.hasStreamEnded) {
                  markEndOfStream(0);
                } else {
                  self._events.raise("sessionStateChange", {
                    state: -1 /* error */,
                    errorType: "mediaSegmentDownload",
                    errorMessage: request.statusCode,
                    httpStatus: request.httpStatus,
                    correlationId: request.correlationId
                  });
                }
              } else {
                fragment.state = fragment.state === 3 /* endOfStream */ ? fragment.state : 0 /* idle */;
                fragment.activeRequest = null;
                fragment.requests = [];
              }
            }
          };
          if (fragment && fragment.state <= 0 /* idle */) {
            fragment.state = 1 /* downloading */;
            fragment.qualityIndex = isNaN(qualityIndexToTry) ? self.qualityIndex : qualityIndexToTry;
            fragment.qualityId = this._streamInfo.qualities[fragment.qualityIndex].id;
            self._loadInitSegment(fragment.qualityIndex, onFragmentAvailable, fragmentIndex);
            const request = new Request(
              {
                url: self._getUrl(fragment),
                fragmentIndex,
                fragment,
                requestType,
                qualityIndex: fragment.qualityIndex,
                qualityId: fragment.qualityId,
                clearDataAfterAppend: true,
                isArrayBuffer: true,
                qualityIndexAttempted: qualityIndexTried,
                currentRetryCount,
                onSuccess: _onSuccess,
                onError: _onRequestError,
                streamType: self.streamType
              },
              this._settings
            );
            fragment.activeRequest = request;
            fragment.requests.push(request);
            log(
              `Download started: ${fragment.qualityId} ${requestType} index=${fragmentIndex} time=${timingApi3.now() - self._startTime}ms stagger=${self.getRequestStaggerTimeMs()}ms`,
              self._settings
            );
            try {
              self.requestManager.start(request);
            } catch (ex) {
              self._events.raise("sessionStateChange", {
                state: -1 /* error */,
                errorType: "mediaSegmentDownload",
                errorMessage: self.requestManager.lastErroredReq.errorMessage,
                httpStatus: self.requestManager.lastErroredReq.httpStatus,
                correlationId: self.requestManager.lastErroredReq.correlationId,
                isBreakingTooManyRequestFlow: true
              });
            }
          }
        }
        assessQuality() {
          const self = this;
          const settings = self._settings;
          let bytesPerSecond = self.requestManager.bytesPerSeconds.average;
          const streamInfo = self._streamInfo;
          const highestAvailableQuality = streamInfo.qualities.length - 1;
          if (!bytesPerSecond) {
            bytesPerSecond = parseFloat(this._storage.getItem(BANDWIDTH_LOCAL_STORAGE_KEY));
          } else if (this.streamType === "video") {
            this._storage.setItem(BANDWIDTH_LOCAL_STORAGE_KEY, String(bytesPerSecond));
          }
          if (!settings.isABREnabled || !bytesPerSecond) {
            self.qualityIndex = Math.min(highestAvailableQuality, settings.targetQuality[self.streamType]);
          } else if (settings.isRBREnabled) {
            self.qualityIndex = Math.round(Math.random() * highestAvailableQuality);
          } else {
            if (!qualityHelperKSActivated) {
              const segmentLength = streamInfo.timeline[0].lengthSeconds;
              const maxABRQuality = Math.min(
                highestAvailableQuality,
                (settings.abrLimitQuality && settings.abrLimitQuality[self.streamType]) ?? highestAvailableQuality
              );
              const targetQuality = selectQuality(
                bytesPerSecond,
                streamInfo.qualities,
                segmentLength,
                maxABRQuality,
                (qualityIndex, fragmentIndex) => self._estimateDownloadSeconds(qualityIndex, fragmentIndex)
              );
              self._async.throttle(
                () => {
                  let logEntry = `Quality check ${self.streamType}: bps=${Math.round(bytesPerSecond)}`;
                  for (let qualityIndex = 0; qualityIndex <= maxABRQuality; qualityIndex++) {
                    const duration = self._estimateDownloadSeconds(qualityIndex, 0);
                    logEntry += ` ${qualityIndex}=${duration.toFixed(2)}s`;
                  }
                  log(logEntry, self._settings);
                },
                "assess",
                1e3
              );
              self.qualityIndex = targetQuality;
            } else {
              let targetQuality = 0;
              let logEntry = `Quality check ${self.streamType}: bps=${Math.round(bytesPerSecond)}`;
              const segmentLength = streamInfo.timeline[0].lengthSeconds;
              const averageWaitPerSegment = segmentLength * 0.4;
              const maxABRQuality = Math.min(
                highestAvailableQuality,
                settings.abrLimitQuality && settings.abrLimitQuality[self.streamType] || highestAvailableQuality
              );
              for (let qualityIndex = 0; qualityIndex <= maxABRQuality; qualityIndex++) {
                const duration = self._estimateDownloadSeconds(qualityIndex, 0);
                logEntry += ` ${qualityIndex}=${duration.toFixed(2)}s`;
                if (duration + averageWaitPerSegment < segmentLength) {
                  targetQuality = qualityIndex;
                }
              }
              self._async.throttle(
                () => {
                  log(logEntry, self._settings);
                },
                "assess",
                1e3
              );
              self.qualityIndex = targetQuality;
            }
          }
        }
        /**
         * Saves the current stream state for potential rollback.
         */
        _saveStreamState() {
          return {
            streamInfo: this._streamInfo,
            streamType: this.streamType,
            fragments: this.fragments,
            initSegments: this._initSegments,
            qualityIndex: this.qualityIndex,
            appendLength: this._appendLength,
            startTime: this._startTime,
            bufferRate: this.bufferRate.clone()
          };
        }
        /**
         * Restores stream state from a saved snapshot.
         */
        _restoreStreamState(state) {
          this._streamInfo = state.streamInfo;
          this.streamType = state.streamType;
          this.fragments = state.fragments;
          this._initSegments = state.initSegments;
          this.qualityIndex = state.qualityIndex;
          this._appendLength = state.appendLength;
          this._startTime = state.startTime;
          this.bufferRate = state.bufferRate;
          this._isAppending = false;
        }
        /**
         * Applies new stream info, aborting pending requests and resetting state.
         */
        _applyNewStreamInfo(streamInfo) {
          this._streamInfo = streamInfo;
          this.streamType = streamInfo.streamType;
          this.abortAll();
          this._initRequestManager.abortAll();
          this._async.clearTimeout(this._appendTimeoutId);
          this._appendTimeoutId = 0;
          this._isAppending = true;
          this._initSegments = [];
          this.qualityIndex = Math.max(
            0,
            Math.min(this._streamInfo.qualities.length - 1, this._settings.targetQuality[this.streamType])
          );
          this.fragments = this._streamInfo.timeline.map((entry, i) => {
            return {
              state: 0 /* idle */,
              qualityIndex: -1,
              qualityId: "",
              requestType: "media",
              fragmentIndex: i,
              time: entry,
              activeRequest: null,
              requests: []
            };
          });
          this._appendLength = 0;
          this._startTime = timingApi3.now();
          this.bufferRate.reset();
        }
        /**
         * Clears the SourceBuffer and invokes the appropriate callback.
         * @param onSuccess - Called when buffer clearing completes successfully
         * @param onError - Called if buffer clearing fails
         */
        _clearBufferWithCallback(onSuccess, onError) {
          if (!this._buffer) {
            onSuccess();
            return;
          }
          const buffer = this._buffer;
          this._events.off(buffer);
          let isCleanedUp = false;
          const cleanup = () => {
            if (isCleanedUp) {
              return;
            }
            isCleanedUp = true;
            this._events.off(buffer, "updateend");
            this._events.off(buffer, "error");
          };
          const handleError = (error) => {
            log(`Error during buffer clearing in switchStream: ${error}`, this._settings);
            cleanup();
            onError(error);
          };
          const completeSwitch = () => {
            cleanup();
            if (!this._isDisposed) {
              onSuccess();
            }
          };
          const handleBufferError = (event) => {
            handleError(event);
          };
          try {
            this._events.on(buffer, "updateend", completeSwitch);
            this._events.on(buffer, "error", handleBufferError);
            if (buffer.updating) {
              buffer.abort();
            }
            const duration = this._videoElement.duration;
            const clearEnd = Number.isFinite(duration) && duration > 0 ? duration : Number.MAX_SAFE_INTEGER;
            buffer.remove(0, clearEnd);
          } catch (e) {
            handleError(e);
          }
        }
        _getNextQualityToTry(triedQualities) {
          const self = this;
          const newLowerQuality = Math.min(...triedQualities) - 1;
          if (newLowerQuality < 0) {
            const higherQuality = Math.max(...triedQualities) + 1;
            return higherQuality < self._streamInfo.qualities.length ? higherQuality : -1;
          }
          return newLowerQuality;
        }
        _estimateDownloadSeconds(qualityIndex, fragmentIndex) {
          const self = this;
          const quality = self._streamInfo.qualities[qualityIndex];
          const segmentLength = self._streamInfo.timeline[fragmentIndex || 0].lengthSeconds;
          const bandwidth = quality.bandwidth / 8;
          const totalBytes = bandwidth * segmentLength;
          let bytesPerSecond = self.requestManager.bytesPerSeconds.average;
          if (!bytesPerSecond) {
            bytesPerSecond = parseFloat(this._storage.getItem(BANDWIDTH_LOCAL_STORAGE_KEY));
            if (this._settings.limitMaxDefaultbandwidth && this._videoSegmentsDownloadCount === 0) {
              bytesPerSecond = Math.min(bytesPerSecond, self._settings.defaultBandwidth);
            }
          } else if (this.streamType === "video") {
            this._storage.setItem(BANDWIDTH_LOCAL_STORAGE_KEY, String(bytesPerSecond));
          }
          const averageBytesPerSecond = bytesPerSecond || self._settings.defaultBandwidth;
          return totalBytes / averageBytesPerSecond;
        }
        _decryptResponseIfNeeded(req, onDecryptionSuccess, onDecryptionFailure) {
          if (this._decryptor && (this._streamInfo.contentProtection || this._streamInfo.importedKey) && // Work item #2905481: Remove @typescript-eslint/no-non-null-assertion overrides
          // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
          req.requestUrl.indexOf("enableEncryption=1") !== -1 && !this._settings.NoEncryptionCDNPlayback) {
            if (this._settings.isDecryptorV2Enabled) {
              this._decryptor.decryptV2(
                // Work item #2905481: Remove @typescript-eslint/no-non-null-assertion overrides
                // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                req.data,
                // Work item #2905481: Remove @typescript-eslint/no-non-null-assertion overrides
                // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                this._streamInfo.contentProtection,
                // Some way of matching the right importedKey
                // Work item #2905481: Remove @typescript-eslint/no-non-null-assertion overrides
                // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                this._streamInfo.contentProtection.iv,
                (data) => {
                  req.data = new Uint8Array(data);
                  onDecryptionSuccess();
                },
                (error) => {
                  onDecryptionFailure(error);
                }
              );
            } else {
              this._decryptor.decrypt(
                // Work item #2905481: Remove @typescript-eslint/no-non-null-assertion overrides
                // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                req.data,
                // Work item #2905481: Remove @typescript-eslint/no-non-null-assertion overrides
                // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                this._streamInfo.importedKey,
                // Work item #2905481: Remove @typescript-eslint/no-non-null-assertion overrides
                // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                this._streamInfo.contentProtection.iv,
                (data) => {
                  req.data = new Uint8Array(data);
                  onDecryptionSuccess();
                },
                (error) => {
                  onDecryptionFailure(error);
                }
              );
            }
          } else {
            onDecryptionSuccess();
          }
        }
        _loadInitSegment(qualityIndex, onFragmentAvailable, mediaFragmentIndex) {
          const self = this;
          const qualities = self._streamInfo.qualities;
          const qualityId = qualities[qualityIndex].id;
          const requestType = "init";
          const _onDecryptionError = (decryptionError) => {
            self._events.raise("sessionStateChange", {
              state: -1 /* error */,
              errorType: "segmentDecryptionError",
              errorMessage: getDecryptorErrorString(decryptionError, this._settings)
            });
          };
          const _onRequestError = (req) => {
            if (!self._isDisposed) {
              if (req.state === -2 /* disconnected */) {
                self._initSegments[qualityIndex] = void 0;
                self._events.raise("sessionStateChange", {
                  state: -2 /* disconnected */,
                  errorType: "initSegmentDownload",
                  errorMessage: req.statusCode,
                  httpStatus: req.httpStatus,
                  correlationId: req.correlationId
                });
              } else if (!req.isAborted) {
                req.state = -1 /* error */;
                self._events.raise("sessionStateChange", {
                  state: -1 /* error */,
                  errorType: "initSegmentDownload",
                  errorMessage: req.statusCode,
                  httpStatus: req.httpStatus,
                  correlationId: req.correlationId
                });
              } else {
                self._initSegments[qualityIndex] = void 0;
              }
            }
          };
          const _onSuccess = (req) => {
            if (!self._isDisposed) {
              this._decryptResponseIfNeeded(
                req,
                () => {
                  req.state = 2 /* downloaded */;
                  log(
                    `Download complete : ${self.streamType} ${req.qualityId} ${req.requestType}`,
                    self._settings
                  );
                  onFragmentAvailable(req);
                },
                (error) => {
                  _onDecryptionError(error);
                }
              );
            }
          };
          if (!self._initSegments[qualityIndex]) {
            const request = self._initSegments[qualityIndex] = new Request(
              {
                url: this._getInitUrl(qualityIndex),
                requestType,
                qualityIndex,
                qualityId,
                isArrayBuffer: true,
                onSuccess: _onSuccess,
                onError: _onRequestError,
                streamType: self.streamType
              },
              this._settings
            );
            log(`Download started: ${self.streamType} ${qualityId} ${requestType}`, self._settings);
            try {
              self._initRequestManager.start(request);
            } catch (ex) {
              self._events.raise("sessionStateChange", {
                state: -1 /* error */,
                errorType: "initSegmentDownload",
                errorMessage: self._initRequestManager.lastErroredReq.errorMessage,
                httpStatus: self._initRequestManager.lastErroredReq.httpStatus,
                correlationId: self._initRequestManager.lastErroredReq.correlationId,
                isBreakingTooManyRequestFlow: true
              });
            }
          }
        }
        _getInitUrl(qualityIndex) {
          const urlPart = this._streamInfo.initUrlFormat.replace(
            "$RepresentationID$",
            this._streamInfo.qualities[qualityIndex].id
          );
          return this._manifest.baseUrl + urlPart;
        }
        _getUrl(fragment) {
          const urlPart = this._streamInfo.fragUrlFormat.replace("$RepresentationID$", fragment.qualityId).replace("$Time$", `${fragment.time.start}`);
          return this._manifest.baseUrl + urlPart;
        }
      };
    }
  });

  // dashling/StreamController.ts
  function isMediaSourceReadyState(value, state) {
    return value === state || value === MediaSourceReadyState[state];
  }
  var PERMITTED_GAP_SECONDS_BETWEEN_RANGES, SEEK_TIME_BUFFER_SECONDS, HEALTH_CHECK_TIMER_MS, MAX_TIME_FOR_SEEK_MS, AUDIO_STREAM2, timingApi4, MediaSourceReadyState, StreamController;
  var init_StreamController = __esm({
    "dashling/StreamController.ts"() {
      init_EventGroup();
      init_Async();
      init_Stream();
      init_MetricSet();
      init_Utilities();
      init_DashlingEnums();
      init_Decryptor();
      PERMITTED_GAP_SECONDS_BETWEEN_RANGES = 0.06;
      SEEK_TIME_BUFFER_SECONDS = 0.5;
      HEALTH_CHECK_TIMER_MS = 1e3;
      MAX_TIME_FOR_SEEK_MS = 3e3;
      AUDIO_STREAM2 = "audio";
      timingApi4 = typeof performance !== "undefined" && typeof performance.now === "function" ? performance : Date;
      MediaSourceReadyState = /* @__PURE__ */ ((MediaSourceReadyState2) => {
        MediaSourceReadyState2[MediaSourceReadyState2["closed"] = 0] = "closed";
        MediaSourceReadyState2[MediaSourceReadyState2["open"] = 1] = "open";
        MediaSourceReadyState2[MediaSourceReadyState2["ended"] = 2] = "ended";
        return MediaSourceReadyState2;
      })(MediaSourceReadyState || {});
      StreamController = class {
        constructor(videoElement, mediaSource, settings, decryptor) {
          __publicField(this, "streams");
          __publicField(this, "stalls");
          __publicField(this, "_isDisposed");
          __publicField(this, "_events");
          __publicField(this, "_async");
          __publicField(this, "_mediaSource");
          __publicField(this, "_settings");
          __publicField(this, "_selectedAudioTrackIndex");
          __publicField(this, "_bufferRate");
          __publicField(this, "_appendedSeconds");
          __publicField(this, "_requestTimerIds");
          __publicField(this, "_appendIndex");
          __publicField(this, "_nextRequestTimerId");
          __publicField(this, "_seekingTimerId");
          __publicField(this, "_lastCurrentTime");
          __publicField(this, "_lastTimeBeforeSeek");
          __publicField(this, "_startTime");
          __publicField(this, "_videoElement");
          __publicField(this, "_playbackMonitorId");
          __publicField(this, "_canPlay");
          __publicField(this, "_timeAtStall");
          __publicField(this, "_decryptor");
          __publicField(this, "_stallCheckTimer");
          __publicField(this, "_healthCheckLastTime");
          __publicField(this, "_timeAtLastSeek");
          this._events = new EventGroup(this);
          this._async = new Async(this);
          this._mediaSource = mediaSource;
          this._settings = settings;
          this._bufferRate = new MetricSet(3);
          this._appendedSeconds = 0;
          this._requestTimerIds = [0, 0];
          this.streams = [];
          this._appendIndex = 0;
          this._nextRequestTimerId = 0;
          this._seekingTimerId = 0;
          this.stalls = 0;
          this._lastCurrentTime = 0;
          this._lastTimeBeforeSeek = 0;
          this._startTime = 0;
          this._videoElement = videoElement;
          this._playbackMonitorId = 0;
          this._canPlay = true;
          this._timeAtStall = 0;
          this._isDisposed = false;
          this._decryptor = decryptor;
          this._healthCheckLastTime = 0;
          this._selectedAudioTrackIndex = 0;
          this._initializeVideoElement();
          this._initializeStreams(videoElement, mediaSource, settings);
          if (this.streams.length && settings && settings.startTime) {
            const stream = this.streams[0];
            const firstFragmentDuration = stream.fragments[0].time.lengthSeconds;
            this._appendIndex = Math.max(
              0,
              Math.min(
                stream.fragments.length - 1,
                Math.floor((settings.startTime - SEEK_TIME_BUFFER_SECONDS) / firstFragmentDuration)
              )
            );
          }
        }
        dispose() {
          const self = this;
          if (!self._isDisposed) {
            self._isDisposed = true;
            self._adjustPlaybackMonitor(false);
            self._events.dispose();
            self._async.dispose();
            for (let i = 0; self.streams && i < self.streams.length; i++) {
              self.streams[i].dispose();
            }
            self._videoElement = null;
            self._mediaSource = null;
            self._decryptor = void 0;
          }
        }
        start() {
          this._startTime = timingApi4.now();
          this._setCanPlay(false);
          this._loadNextFragment();
          this._adjustPlaybackMonitor(true);
        }
        getAvgBandwidthInBps() {
          if (!this._isDisposed) {
            for (const stream of this.streams) {
              if (stream.streamType === "video") {
                return stream.getAvgBandwidthInBps();
              }
            }
          }
          return void 0;
        }
        /** Gets the current playing fragment's quality for the given stream type. */
        getPlayingQuality(streamType) {
          if (!this._isDisposed) {
            for (const stream of this.streams) {
              if (stream.streamType === streamType) {
                const currentTime = this._videoElement.currentTime;
                const fragmentIndex = Math.min(
                  stream.fragments.length - 1,
                  Math.floor(currentTime / stream.fragments[0].time.lengthSeconds)
                );
                const qualityIndex = stream.fragments[fragmentIndex].qualityIndex;
                return qualityIndex >= 0 ? qualityIndex : stream.qualityIndex;
              }
            }
          }
          return 0;
        }
        /** Gets the current default current quality for the given stream type. */
        getBufferingQuality(streamType) {
          if (!this._isDisposed) {
            for (const stream of this.streams) {
              if (stream.streamType === streamType) {
                return stream.qualityIndex;
              }
            }
          }
          return 0;
        }
        getInitialPlaybackQuality() {
          if (!this._isDisposed) {
            for (const stream of this.streams) {
              if (stream.streamType === "video" && stream.fragments.length > 0) {
                return stream.fragments[0].qualityId;
              }
            }
          }
          return null;
        }
        getBufferRate() {
          return this._bufferRate.average;
        }
        getRemainingBuffer(offsetFromCurrentTime) {
          const self = this;
          let remainingBuffer = 0;
          if (!self._isDisposed) {
            let currentTime = (self._settings.startTime || self._videoElement.currentTime) + (offsetFromCurrentTime || 0);
            const bufferRanges = self._videoElement.buffered;
            if (!currentTime && bufferRanges.length > 0 && bufferRanges.start(0) < 1) {
              currentTime = bufferRanges.start(0);
            }
            for (let i = 0; i < bufferRanges.length; i++) {
              if (currentTime >= bufferRanges.start(i) && currentTime <= bufferRanges.end(i)) {
                let end = bufferRanges.end(i);
                while (++i < bufferRanges.length && bufferRanges.start(i) - end < PERMITTED_GAP_SECONDS_BETWEEN_RANGES) {
                  end = bufferRanges.end(i);
                }
                remainingBuffer = end - currentTime;
                break;
              }
            }
          }
          return remainingBuffer;
        }
        getTimeUntilUnderrun(offsetFromCurrentTime) {
          let timeUntilUnderrun = Number.MAX_VALUE;
          const self = this;
          if (!self._isDisposed) {
            const currentTime = self._settings.startTime || Math.max(0.5, self._videoElement.currentTime);
            const remainingDuration = self._settings.manifest.mediaDuration - currentTime - 0.5;
            const remainingBuffer = this.getRemainingBuffer(offsetFromCurrentTime);
            const bufferRate = this.getBufferRate();
            const confidence = Math.min(1, Math.max(0, remainingBuffer / this._settings.safeBufferSeconds));
            if (remainingDuration > remainingBuffer) {
              const estimatedAdditionalBuffer = remainingBuffer * bufferRate;
              timeUntilUnderrun = remainingBuffer + confidence * estimatedAdditionalBuffer;
              if (timeUntilUnderrun > Math.min(remainingDuration, self._settings.maxBufferSeconds * 0.5)) {
                timeUntilUnderrun = Number.MAX_VALUE;
              }
            }
          }
          return timeUntilUnderrun;
        }
        reset(resetAudioStreamOnly) {
          this._onThrottledSeek(true, resetAudioStreamOnly);
        }
        /**
         * Gets metadata for all available audio tracks.
         * @returns Array of audio track metadata, or empty array if no audio tracks
         */
        getAvailableAudioTracks() {
          const audioStreams = this._settings.manifest?.streams.audio;
          if (!audioStreams || audioStreams.length === 0) {
            return [];
          }
          return audioStreams.map((stream, index) => ({
            index,
            lang: stream.lang,
            label: stream.label,
            role: stream.role,
            adaptationSetId: stream.adaptationSetId
          }));
        }
        /**
         * Gets the index of the currently selected audio track.
         * @returns Current audio track index
         */
        getCurrentAudioTrack() {
          return this._selectedAudioTrackIndex;
        }
        /**
         * Switches to a different audio track by index.
         * Reuses the existing SourceBuffer (like dash.js/hls.js) to avoid SourceBuffer limit issues.
         * If the switch fails, an error event is raised and the track selection remains unchanged.
         * Note: All audio tracks must have the same mimeType and codecs to be switchable.
         * @param index - Index of the audio track to switch to
         */
        switchAudioTrack(index) {
          if (this._isDisposed || !this._videoElement || !this._mediaSource) {
            return;
          }
          const audioStreams = this._settings.manifest?.streams.audio;
          if (!audioStreams || index < 0 || index >= audioStreams.length) {
            return;
          }
          if (index === this._selectedAudioTrackIndex) {
            return;
          }
          const newTrack = audioStreams[index];
          if (!newTrack.timeline || newTrack.timeline.length === 0) {
            log("Cannot switch to audio track with empty timeline", this._settings);
            this._events.raise("sessionStateChange", {
              state: -1 /* error */,
              errorType: "audioTrackInvalid",
              errorMessage: "Cannot switch to audio track with empty timeline"
            });
            return;
          }
          if (this._selectedAudioTrackIndex >= audioStreams.length) {
            this._selectedAudioTrackIndex = 0;
          }
          const currentTrack = audioStreams[this._selectedAudioTrackIndex];
          if (currentTrack.mimeType !== newTrack.mimeType || currentTrack.codecs !== newTrack.codecs) {
            const currentCodec = `${currentTrack.mimeType};codecs=${currentTrack.codecs}`;
            const newCodec = `${newTrack.mimeType};codecs=${newTrack.codecs}`;
            log(
              `Cannot switch audio track: incompatible codecs. Current: ${currentCodec}, Requested: ${newCodec}`,
              this._settings
            );
            this._events.raise("sessionStateChange", {
              state: -1 /* error */,
              errorType: "audioTrackIncompatible",
              errorMessage: `Cannot switch from ${currentCodec} to ${newCodec}`
            });
            return;
          }
          const readyState = this._mediaSource.readyState;
          if (readyState === "closed") {
            log("Cannot switch audio track: MediaSource is closed", this._settings);
            return;
          }
          const wasEnded = readyState === "ended";
          const currentTime = this._videoElement.currentTime;
          const audioStream = this.streams.find((stream) => stream.streamType === AUDIO_STREAM2);
          if (!audioStream) {
            return;
          }
          audioStream.switchStream(newTrack, () => {
            if (this._isDisposed) {
              return;
            }
            if (!audioStream.fragments.length) {
              log("Audio track switch callback found empty fragments array", this._settings);
              return;
            }
            this._selectedAudioTrackIndex = index;
            const fragmentLength = audioStream.fragments[0].time.lengthSeconds;
            const fragmentIndex = Math.floor(Math.max(0, currentTime - SEEK_TIME_BUFFER_SECONDS) / fragmentLength);
            this._appendIndex = Math.min(fragmentIndex, audioStream.fragments.length - 1);
            if (wasEnded) {
              log("MediaSource transitioned from ended state for audio track switch", this._settings);
            }
            this._loadNextFragment();
          });
        }
        _initializeVideoElement() {
          const self = this;
          const videoElement = this._videoElement;
          if (videoElement) {
            this._events.onAll(videoElement, {
              seeking: self._onVideoSeeking,
              error: self._onVideoError,
              play: self._onPauseStateChange,
              pause: self._onPauseStateChange,
              playing: () => {
                self._onPlayingStateChange(true);
              },
              waiting: () => {
                self._onPlayingStateChange(false);
              },
              ended: self._onVideoEnded,
              ratechange: self._onVideoRateChange
            });
          }
        }
        _initializeStreams(videoElement, mediaSource, settings) {
          const self = this;
          const manifestStreams = settings && settings.manifest && settings.manifest.streams || null;
          const streams = [];
          if (manifestStreams) {
            if (manifestStreams.audio && manifestStreams.audio.length > 0) {
              streams.push(
                new Stream(manifestStreams.audio[0], mediaSource, videoElement, settings, this._decryptor)
              );
            }
            if (manifestStreams.video && manifestStreams.video.length > 0) {
              streams.push(
                new Stream(manifestStreams.video[0], mediaSource, videoElement, settings, this._decryptor)
              );
            }
          }
          self.streams = streams;
          const events = self._events;
          const _forwardSessionStateChange = (ev) => {
            events.raise("sessionStateChange", ev);
          };
          for (const stream of streams) {
            events.on(stream, "sessionStateChange", _forwardSessionStateChange);
            stream.initialize();
          }
        }
        _loadNextFragment() {
          const self = this;
          if (!self._isDisposed) {
            const _enqueueNextLoad = (index, delay) => {
              if (!self._isDisposed) {
                const requestTimerIds = self._requestTimerIds;
                if (requestTimerIds[index]) {
                  self._async.clearTimeout(requestTimerIds[index]);
                }
                requestTimerIds[index] = self._async.setTimeout(() => {
                  requestTimerIds[index] = 0;
                  self._loadNextFragment();
                }, delay);
              }
            };
            const candidates = self._getDownloadCandidates();
            for (let streamIndex = 0; streamIndex < candidates.downloads.length; streamIndex++) {
              const streamDownloads = candidates.downloads[streamIndex];
              const stream = self.streams[streamIndex];
              for (let downloadIndex = 0; downloadIndex < streamDownloads.length; downloadIndex++) {
                const fragmentIndex = streamDownloads[downloadIndex];
                const previousFragment = stream.fragments[fragmentIndex - 1];
                const activeRequest = previousFragment && previousFragment.activeRequest;
                const previousRequest = activeRequest && activeRequest.state === 1 /* downloading */ ? activeRequest : null;
                const minDelay = stream.getRequestStaggerTimeMs();
                const timeSincePreviousFragment = previousRequest ? timingApi4.now() - previousRequest.startTime : 0;
                if (!previousRequest || timeSincePreviousFragment >= minDelay) {
                  stream.load(fragmentIndex, () => {
                    self._appendNextFragment();
                  });
                } else {
                  _enqueueNextLoad(streamIndex, minDelay - timeSincePreviousFragment);
                  break;
                }
              }
            }
            if (candidates.isAtMax) {
              _enqueueNextLoad(0, 300);
            }
          }
        }
        _appendNextFragment() {
          const self = this;
          const streams = self.streams;
          let stream;
          let streamIndex;
          if (!self._isDisposed) {
            const currentTime = self._settings.startTime || self._videoElement.currentTime;
            const mediaSource = self._mediaSource;
            if (streams && streams.length && mediaSource && !isMediaSourceReadyState(mediaSource.readyState, 0 /* closed */)) {
              while (self._appendIndex < streams[0].fragments.length) {
                let canAppend = true;
                let allStreamsAppended = true;
                for (streamIndex = 0; streamIndex < streams.length; streamIndex++) {
                  stream = streams[streamIndex];
                  canAppend = canAppend && (stream.canAppend(self._appendIndex) || stream.isAppended(self._appendIndex));
                  const { state } = stream.fragments[self._appendIndex];
                  if (this._settings.checkForPlaybackStallsOnDemand) {
                    allStreamsAppended = allStreamsAppended && (state === 5 /* appended */ || state === 7 /* appendedButDataMissing */ || state === 3 /* endOfStream */);
                  } else {
                    allStreamsAppended = allStreamsAppended && (state === 5 /* appended */ && !stream.isMissing(self._appendIndex, currentTime) || state === 3 /* endOfStream */);
                  }
                }
                if (canAppend) {
                  for (streamIndex = 0; streamIndex < streams.length; streamIndex++) {
                    stream = streams[streamIndex];
                    if (!stream.isAppended(self._appendIndex)) {
                      stream.append(self._appendIndex, () => {
                        self._appendNextFragment();
                      });
                    }
                    const { state } = stream.fragments[self._appendIndex];
                    allStreamsAppended = allStreamsAppended && (state === 5 /* appended */ || state === 7 /* appendedButDataMissing */ || state === 3 /* endOfStream */);
                  }
                }
                if (allStreamsAppended) {
                  const fragment = self.streams[0].fragments[self._appendIndex];
                  if (!fragment.activeRequest.hasUpdatedBufferRate) {
                    fragment.activeRequest.hasUpdatedBufferRate = true;
                    self._appendedSeconds += fragment.time.lengthSeconds;
                    const now = timingApi4.now();
                    const duration = (now - self._startTime) / 1e3;
                    self._bufferRate.append(self._appendedSeconds / (duration || 0.1));
                  }
                  self._appendIndex++;
                  if (self._settings.startTime) {
                    try {
                      self._videoElement.currentTime = self._settings.startTime;
                      self._settings.startTime = 0;
                    } catch (e) {
                    }
                  }
                  self._checkCanPlay();
                } else {
                  break;
                }
              }
              if (self._appendIndex === streams[0].fragments.length && isMediaSourceReadyState(mediaSource.readyState, 1 /* open */)) {
                mediaSource.endOfStream();
              }
              self._loadNextFragment();
            }
          }
        }
        _adjustPlaybackMonitor(isEnabled) {
          const self = this;
          if (!isEnabled && self._playbackMonitorId) {
            self._async.clearTimeout(self._playbackMonitorId);
            self._playbackMonitorId = 0;
          } else if (isEnabled && !self._playbackMonitorId) {
            self._playbackMonitorId = self._async.setInterval(() => {
              self._checkCanPlay();
            }, 200);
          }
        }
        _checkCanPlay() {
          const self = this;
          const timeUntilUnderrun = self.getTimeUntilUnderrun();
          const allowedSeekAhead = 0.5;
          const videoElement = self._videoElement;
          const currentTime = self._lastCurrentTime = videoElement.currentTime;
          if (self._canPlay && timeUntilUnderrun < 0.1 && !self._timeAtStall) {
            self._timeAtStall = self._lastCurrentTime;
            self._async.setTimeout(() => {
              const timeAtStall = self._timeAtStall;
              self._timeAtStall = 0;
              if (!self._isDisposed && videoElement.currentTime === timeAtStall) {
                self.stalls++;
                self._setCanPlay(false);
              }
            }, 200);
          }
          if (!self._canPlay) {
            const firstStream = self.streams[0];
            const fragmentLength = firstStream.fragments[0].time.lengthSeconds;
            if (timeUntilUnderrun > fragmentLength && self.getBufferRate() > 1 || timeUntilUnderrun > self._settings.safeBufferSeconds) {
              self._setCanPlay(true);
            } else if (self.getTimeUntilUnderrun(allowedSeekAhead) > self._settings.safeBufferSeconds) {
              videoElement.currentTime = Math.min(currentTime + allowedSeekAhead, videoElement.duration);
              self._setCanPlay(true);
            }
          }
          self._events.raise("sessionStateChange", {
            state: self._canPlay ? self._videoElement.paused ? 8 /* paused */ : 7 /* playing */ : 6 /* buffering */
          });
          if (self._settings.publishEventInfo && self._decryptor && self._decryptor.state === 2 /* CRYPTO_INITIALIZED */ && self._canPlay) {
            self._settings.publishEventInfo({ hmacInfoState: "APPLY" });
          }
        }
        /**
         * This method builds up an array of arrays, one for each stream, where the contents are the fragment indexes that can
         * be downloaded.
         *
         * There are a number of criteria we need to look at to determine what the candidates are:
         *
         * 1. The fragment must be in 'idle' or less state.
         * 2. The index must not start beyond the (currentTime + maxBufferSeconds) max index.
         * 3. Respect max concurrency: downloading the fragment will not result in concurrent requests than allowed in settings.
         * 4. The index must not be greater (than an amount specified in settings) than the first 'non-ready'
         *    index of any other stream. (We don't want one stream to get too far ahead of another, it's a waste
         *    of bandwidth.)
         *
         * In order to find candidates that fit all of these criteria, we do this:
         *
         * 1. We start with a fragment range that's valid: fragmentAtCurrentTime to (currentTime + maxBufferTime).
         * 2. We ask the stream to ensure this range's states are correct (by scanning for fragments that report appended but are missing.)
         * 3. We need to understand what the soonest missing fragment of all streams is. We go find this minMissingIndex value.
         * 4. From there, we go through each stream and start adding missing indexes to an array, until either any of these occur:
         *      a. Our active requests + the current length is \> max concurrent for the stream
         *      b. The index exceeds (startIndex + maxSegmentLeadCount)
         *
         * Once we have all stream's missing index arrays built, we return the result which is used to enqueue loading.
         */
        _getDownloadCandidates() {
          const self = this;
          const currentRange = self._getCurrentFragmentRange();
          const downloads = [];
          let totalCandidates = 0;
          if (currentRange.start > -1) {
            self._ensureStreamsUpdated(currentRange);
            const firstMissingIndex = self._getMissingFragmentIndex(currentRange);
            if (firstMissingIndex >= 0) {
              currentRange.start = Math.max(currentRange.start, firstMissingIndex);
              for (let i = 0; i < self.streams.length; i++) {
                const stream = self.streams[i];
                const indices = self._getDownloadableIndexes(stream, currentRange);
                downloads.push(indices);
                totalCandidates += indices.length;
              }
            }
          }
          const isAtMax = !totalCandidates && currentRange.end >= 0 && currentRange.end < self.streams[0].fragments.length - 1;
          return {
            downloads,
            isAtMax
          };
        }
        /**
         * Gets the current fragment range, starting at video currentTime and ending at
         * video end, or time+maxBufferSeconds if it's sooner, and returns as an
         * object: `{ start: 0, stop: 0 }`
         */
        _getCurrentFragmentRange() {
          const self = this;
          const videoElement = self._videoElement;
          const duration = self._settings.manifest.mediaDuration;
          if (duration > 0) {
            let currentTime = self._settings.startTime || videoElement.currentTime;
            const isAtEnd = currentTime + 5e-3 >= duration;
            const firstStream = self.streams[0];
            const fragmentCount = firstStream.fragments.length;
            const fragmentLength = firstStream.fragments[0].time.lengthSeconds;
            if (!isAtEnd) {
              if (currentTime > SEEK_TIME_BUFFER_SECONDS) {
                currentTime -= SEEK_TIME_BUFFER_SECONDS;
              }
              return {
                start: Math.max(0, Math.min(fragmentCount - 1, Math.floor(currentTime / fragmentLength))),
                end: Math.max(
                  0,
                  Math.min(
                    fragmentCount - 1,
                    Math.ceil((currentTime + self._settings.maxBufferSeconds) / fragmentLength)
                  )
                )
              };
            }
          }
          return {
            start: -1,
            end: -1
          };
        }
        /** Assess quality level for ABR and check for missing fragments. */
        _ensureStreamsUpdated(range) {
          const self = this;
          const currentTime = self._videoElement.currentTime;
          for (const stream of self.streams) {
            stream.assessQuality();
            if (!this._settings.checkForPlaybackStallsOnDemand) {
              for (let fragmentIndex = range.start; fragmentIndex <= range.end; fragmentIndex++) {
                if (stream.isMissing(fragmentIndex, currentTime)) {
                  const fragment = stream.fragments[fragmentIndex];
                  log(
                    `Missing fragment reset: stream=${stream.streamType}index=${fragmentIndex} [${fragment.time.startSeconds}]`,
                    self._settings
                  );
                  stream.fragments[fragmentIndex].state = 0 /* idle */;
                }
              }
            }
          }
        }
        /** Gets the first missing fragment index in all streams. */
        _getMissingFragmentIndex(range) {
          const self = this;
          for (let fragmentIndex = range.start; fragmentIndex <= range.end; fragmentIndex++) {
            for (const stream of self.streams) {
              const fragment = stream.fragments[fragmentIndex];
              if (fragment.state <= 0 /* idle */) {
                return fragmentIndex;
              }
            }
          }
          return -1;
        }
        /**
         * Builds up an array of indexes of download candidates for the stream, taking into consideration
         * the range given, the lead count defined in settings, and the max concurrency for the stream.
         */
        _getDownloadableIndexes(stream, range) {
          const self = this;
          const indexes = [];
          const endIndex = Math.min(range.end, range.start + self._settings.maxSegmentLeadCount[stream.streamType]);
          const maxRequests = self._settings.maxConcurrentRequests[stream.streamType] - stream.getActiveRequestCount();
          for (let fragmentIndex = range.start; indexes.length < maxRequests && fragmentIndex <= endIndex; fragmentIndex++) {
            if (stream.fragments[fragmentIndex].state <= 0 /* idle */) {
              indexes.push(fragmentIndex);
            }
          }
          return indexes;
        }
        _setCanPlay(isAllowed) {
          if (this._canPlay !== isAllowed) {
            this._canPlay = isAllowed;
            this._onVideoRateChange();
          }
        }
        _onVideoSeeking() {
          if (!this._lastTimeBeforeSeek) {
            this._lastTimeBeforeSeek = this._lastCurrentTime;
          }
          if (this._seekingTimerId) {
            this._async.clearTimeout(this._seekingTimerId);
          }
          this._setCanPlay(false);
          this._settings.startTime = 0;
          this._seekingTimerId = this._async.setTimeout(this._onThrottledSeek, 300);
          this._onPlayingStateChange(false);
        }
        _onThrottledSeek(forceReset, resetAudioStreamOnly) {
          const self = this;
          if (!self._isDisposed) {
            const currentTime = self._videoElement.currentTime;
            const fragmentIndex = Math.floor(
              Math.max(0, currentTime - SEEK_TIME_BUFFER_SECONDS) / self.streams[0].fragments[0].time.lengthSeconds
            );
            const buffered = self._videoElement.buffered;
            let inBufferredRange = false;
            if (this._settings.checkForPlaybackStallsOnDemand) {
              const bufferredTimeRange = self._videoElement.buffered;
              for (let i = 0; i < bufferredTimeRange.length; i++) {
                if (bufferredTimeRange.start(i) <= currentTime && bufferredTimeRange.end(i) > currentTime) {
                  inBufferredRange = true;
                  break;
                }
              }
            }
            let isBufferMissing = false;
            if (this._settings.checkForPlaybackStallsOnDemand) {
              isBufferMissing = this.streams.some((stream) => {
                const fragment = stream.fragments[fragmentIndex];
                return fragment.state === 7 /* appendedButDataMissing */;
              });
            }
            const isBufferAcceptable = inBufferredRange || isBufferMissing || buffered.length === 1 && buffered.start(0) <= Math.max(0, currentTime - 2) && buffered.end(0) > currentTime;
            log("Throttled seek: " + self._videoElement.currentTime, self._settings);
            self._seekingTimerId = 0;
            self._lastTimeBeforeSeek = 0;
            self._async.clearTimeout(self._nextRequestTimerId);
            self._nextRequestTimerId = 0;
            const shouldAbortPendingRequests = forceReset || self._appendIndex < fragmentIndex;
            const shouldClearBuffers = forceReset || self._settings.manifest.mediaDuration > self._settings.maxBufferSeconds && !isBufferAcceptable;
            self._appendIndex = fragmentIndex;
            log("Clearing buffer", self._settings);
            for (const stream of self.streams) {
              if (shouldAbortPendingRequests) {
                if (resetAudioStreamOnly) {
                  if (stream.streamType === AUDIO_STREAM2) {
                    stream.abortAll();
                  }
                } else {
                  stream.abortAll();
                }
              }
              if (shouldClearBuffers) {
                if (resetAudioStreamOnly) {
                  if (stream.streamType === AUDIO_STREAM2) {
                    stream.clearBuffer();
                  }
                } else {
                  stream.clearBuffer();
                }
              }
            }
            this._timeAtLastSeek = timingApi4.now();
            self._appendNextFragment();
          }
        }
        _onPlayingStateChange(isPlaying) {
          if (this._settings.checkForPlaybackStallsOnDemand) {
            this._async.clearTimeout(this._stallCheckTimer);
            if (!isPlaying) {
              this._stallCheckTimer = this._async.setTimeout(() => {
                this._checkPlaybackHealth(false);
              }, HEALTH_CHECK_TIMER_MS);
            }
          }
        }
        _checkPlaybackHealth(isPlaying) {
          if (this._isDisposed) {
            return;
          }
          const shouldWaitMoreForSeekToComplete = timingApi4.now() - this._timeAtLastSeek < MAX_TIME_FOR_SEEK_MS;
          const isForceCheckForStall = !isPlaying || this._healthCheckLastTime === this._videoElement.currentTime;
          const isVideoElementStateValid = !this._videoElement.paused && !this._videoElement.ended;
          let waitTimeForNextRunMS = HEALTH_CHECK_TIMER_MS;
          if (isVideoElementStateValid && !(this._videoElement.seeking && shouldWaitMoreForSeekToComplete) && isForceCheckForStall) {
            const newCurrentTime = this._videoElement.currentTime + 0.5;
            const isPendingForSomeStream = this.streams.some((stream) => {
              const fragment = stream.getFragmentByTimeSeconds(newCurrentTime);
              return fragment && fragment.state !== 5 /* appended */ && fragment.state !== 7 /* appendedButDataMissing */;
            });
            if (!isPendingForSomeStream) {
              this._events.raise("sessionStateChange", {
                state: 10 /* playerStallDetected */
              });
              const bufferredTimeRange = this._videoElement.buffered;
              let inBufferredRange = false;
              for (let i = 0; i < bufferredTimeRange.length; i++) {
                if (bufferredTimeRange.start(i) <= newCurrentTime && bufferredTimeRange.end(i) > newCurrentTime) {
                  inBufferredRange = true;
                  break;
                }
              }
              if (inBufferredRange) {
                this._videoElement.currentTime = newCurrentTime;
                waitTimeForNextRunMS *= 2;
              } else {
                let foundNextBufferredSegment = false;
                for (let i = 0; i < bufferredTimeRange.length; i++) {
                  if (bufferredTimeRange.start(i) >= newCurrentTime) {
                    this._videoElement.currentTime = bufferredTimeRange.start(i);
                    waitTimeForNextRunMS *= 2;
                    foundNextBufferredSegment = true;
                    break;
                  }
                }
                if (!foundNextBufferredSegment) {
                  const isNextSegmentPendingForSomeStream = this.streams.some((stream) => {
                    const fragment = stream.getNextFragmentAfterTimeSeconds(newCurrentTime);
                    return !fragment || fragment.state !== 5 /* appended */ && fragment.state !== 7 /* appendedButDataMissing */;
                  });
                  if (!isNextSegmentPendingForSomeStream) {
                    const timeDiff = this._videoElement.duration - newCurrentTime;
                    let maxSegmentDuration = 0;
                    for (let i = 0; i < this.streams.length; i++) {
                      const lastSegmentDurationInSeconds = this.streams[i].getLastSegmentDuration();
                      if (lastSegmentDurationInSeconds > maxSegmentDuration) {
                        maxSegmentDuration = lastSegmentDurationInSeconds;
                      }
                    }
                    if (timeDiff < maxSegmentDuration) {
                      this._videoElement.currentTime = newCurrentTime;
                      waitTimeForNextRunMS *= 2;
                    }
                  }
                }
              }
            }
          }
          this._healthCheckLastTime = this._videoElement.currentTime;
          this._stallCheckTimer = this._async.setTimeout(this._checkPlaybackHealth, waitTimeForNextRunMS);
        }
        _onVideoError() {
          this._events.raise("sessionStateChange", {
            state: -1 /* error */,
            errorType: "videoElementError",
            errorMessage: getVideoError(this._videoElement)
          });
        }
        _onPauseStateChange() {
          this._adjustPlaybackMonitor(!this._videoElement.paused);
          this._checkCanPlay();
        }
        _onVideoEnded() {
          this._events.raise("sessionStateChange", {
            state: 8 /* paused */
          });
        }
        _onVideoRateChange() {
          const expectedRate = this._canPlay ? 1 : 0;
          const videoElement = this._videoElement;
          if (videoElement.playbackRate !== expectedRate) {
            videoElement.playbackRate = videoElement.defaultPlaybackRate = expectedRate;
          }
        }
      };
    }
  });

  // dashling/Manifest.ts
  function parseContentProtection(adaptationElement) {
    const contentProtectionElement = adaptationElement.querySelector("ContentProtection");
    const ret = {
      schemeIdUri: "",
      keyUri: "",
      // Work item #2905481: Remove @typescript-eslint/no-non-null-assertion overrides
      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      iv: void 0,
      keySystemUri: ""
    };
    if (contentProtectionElement) {
      const segmentEncryptionEle = contentProtectionElement.querySelector("SegmentEncryption");
      const keySystemEle = contentProtectionElement.querySelector("KeySystem");
      const cryptoPeriodEle = contentProtectionElement.querySelector("CryptoPeriod");
      ret.schemeIdUri = segmentEncryptionEle.getAttribute("schemeIdUri");
      ret.keyUri = cryptoPeriodEle.getAttribute("keyUriTemplate");
      ret.iv = hexStringToArrayBuffer(cryptoPeriodEle.getAttribute("IV"));
      ret.keySystemUri = keySystemEle.getAttribute("keySystemUri");
      return ret;
    }
    return null;
  }
  function fromText(manifestText, settings) {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(manifestText, "text/xml");
    const baseUrl = settings.baseUrlOverride || getXmlNodeValue(xmlDoc, "BaseURL", "");
    const mediaDuration = fromISOToSeconds(getAttribute(xmlDoc.documentElement, "mediaPresentationDuration"));
    const streams = {};
    const adaptationSets = xmlDoc.querySelectorAll("AdaptationSet");
    for (let adaptIndex = 0; adaptIndex < adaptationSets.length; adaptIndex++) {
      const adaptationElement = adaptationSets[adaptIndex];
      if (adaptationElement) {
        const contentProtection = parseContentProtection(adaptationElement);
        const timelineElements = adaptationElement.querySelectorAll("S");
        if (!timelineElements || !timelineElements.length) {
          throw "Missing timeline";
        }
        const contentType = getAttribute(adaptationElement, "contentType");
        const representationElements = adaptationElement.querySelectorAll("Representation");
        const segmentTemplateElement = adaptationElement.querySelector("SegmentTemplate");
        const timeScale = Number(getAttribute(segmentTemplateElement, "timescale"));
        const qualities = [];
        const timeline = [];
        const lang = getOptionalAttribute(adaptationElement, "lang");
        const label = getOptionalAttribute(adaptationElement, "label");
        const roleElement = adaptationElement.querySelector("Role");
        const role = roleElement?.getAttribute("value") || void 0;
        const adaptationSetId = getOptionalAttribute(adaptationElement, "id");
        for (let repIndex = 0; repIndex < representationElements.length; repIndex++) {
          const repElement = representationElements[repIndex];
          const height = getAttribute(repElement, "height");
          const quality = {
            id: getAttribute(repElement, "id"),
            bandwidth: Number(getAttribute(repElement, "bandwidth")),
            width: height && Number(getAttribute(repElement, "width")) || 0,
            height: height && Number(height) || 0
          };
          qualities.push(quality);
        }
        let startTime = 0;
        for (let timelineIndex = 0; timelineIndex < timelineElements.length; timelineIndex++) {
          const timelineElement = timelineElements[timelineIndex];
          const repeatCount = Number(getAttribute(timelineElement, "r")) || 0;
          const duration = Number(getAttribute(timelineElement, "d"));
          for (let i = 0; i <= repeatCount; i++) {
            timeline.push({
              start: startTime,
              startSeconds: startTime / timeScale,
              length: duration,
              lengthSeconds: duration / timeScale
            });
            startTime += duration;
          }
        }
        const streamData = {
          streamType: contentType,
          mimeType: getAttribute(adaptationElement, "mimeType"),
          codecs: getAttribute(adaptationElement, "codecs"),
          // Work item #2905481: Remove @typescript-eslint/no-non-null-assertion overrides
          // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
          initUrlFormat: getAttribute(segmentTemplateElement, "initialization"),
          // Work item #2905481: Remove @typescript-eslint/no-non-null-assertion overrides
          // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
          fragUrlFormat: getAttribute(segmentTemplateElement, "media"),
          qualities,
          timeline,
          lang,
          label,
          role,
          adaptationSetId
        };
        if (contentProtection) {
          streamData.contentProtection = {
            schemeIdUri: contentProtection.schemeIdUri,
            keyUri: contentProtection.keyUri,
            iv: contentProtection.iv,
            keySystemUri: contentProtection.keySystemUri
          };
        }
        if (!streams[contentType]) {
          streams[contentType] = [];
        }
        streams[contentType].push(streamData);
      }
    }
    return {
      baseUrl,
      mediaDuration,
      streams
    };
  }
  function fromRequest(request, settings) {
    return {
      // Work item #2905481: Remove @typescript-eslint/no-non-null-assertion overrides
      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      ...fromText(request.data, settings),
      request
    };
  }
  function getAttribute(element, attributeName) {
    return element.getAttribute(attributeName);
  }
  function getOptionalAttribute(element, attributeName) {
    const value = element.getAttribute(attributeName);
    return value || void 0;
  }
  function getXmlNodeValue(xmlDoc, elementName, defaultValue) {
    const element = xmlDoc.getElementsByTagName(elementName)[0];
    const elementText = element && element.childNodes[0];
    return elementText ? elementText.nodeValue : defaultValue;
  }
  function fromISOToSeconds(isoString) {
    let seconds = 0;
    let tempString = isoString.slice(2);
    let tempIndex = tempString.indexOf("H");
    if (tempIndex > -1) {
      seconds += Number(tempString.slice(0, tempIndex)) * 60 * 60;
      tempString = tempString.slice(tempIndex + 1);
    }
    tempIndex = tempString.indexOf("M");
    if (tempIndex > -1) {
      seconds += Number(tempString.slice(0, tempIndex)) * 60;
      tempString = tempString.slice(tempIndex + 1);
    }
    tempIndex = tempString.indexOf("S");
    if (tempIndex > -1) {
      seconds += Number(tempString.slice(0, tempIndex));
    }
    return seconds;
  }
  var init_Manifest = __esm({
    "dashling/Manifest.ts"() {
      init_Utilities();
    }
  });

  // dashling/ManifestParser.ts
  var timingApi5, ManifestParser;
  var init_ManifestParser = __esm({
    "dashling/ManifestParser.ts"() {
      init_RequestManager();
      init_Request();
      init_DashlingEnums();
      init_Manifest();
      timingApi5 = typeof performance !== "undefined" && typeof performance.now === "function" ? performance : Date;
      ManifestParser = class {
        constructor(settings) {
          __publicField(this, "_parseIndex");
          __publicField(this, "_settings");
          __publicField(this, "_requestManager");
          this._parseIndex = 0;
          this._settings = settings;
          this._requestManager = new RequestManager(settings);
        }
        dispose() {
          if (this._requestManager) {
            this._requestManager.dispose();
            this._requestManager = null;
          }
        }
        parse(url, onSuccess, onError) {
          const parseIndex = ++this._parseIndex;
          const onDownloadSuccess = (req) => {
            if (this._parseIndex === parseIndex) {
              try {
                const startTime = timingApi5.now();
                const manifest = fromRequest(req, this._settings);
                const manifestParseTime = timingApi5.now() - startTime;
                if (this._settings.publishOperationStats) {
                  this._settings.publishOperationStats({
                    operationName: "manifestParse",
                    processingTimeMs: manifestParseTime
                  });
                }
                onSuccess(manifest);
              } catch (e) {
                if (typeof e === "object") {
                  e.data = `${req.data}`;
                }
                onError("manifestParse", e, req.httpStatus, req.correlationId);
              }
            }
          };
          const onDownloadError = (req) => {
            if (this._parseIndex === parseIndex) {
              onError(
                req.state === -2 /* disconnected */ ? "networkDisconnected" : "manifestDownload",
                req.statusCode,
                req.httpStatus,
                req.correlationId
              );
            }
          };
          const request = new Request(
            {
              url,
              requestType: "manifest",
              onSuccess: onDownloadSuccess,
              onError: onDownloadError
            },
            this._settings
          );
          this._requestManager.start(request);
        }
      };
    }
  });

  // dashling/Dashling.ts
  var _sessionCount, timingApi6, Dashling;
  var init_Dashling = __esm({
    "dashling/Dashling.ts"() {
      init_Settings();
      init_StreamController();
      init_DashlingEnums();
      init_ManifestParser();
      init_EventGroup();
      init_Decryptor();
      _sessionCount = 0;
      timingApi6 = typeof performance !== "undefined" && typeof performance.now === "function" ? performance : Date;
      Dashling = class {
        constructor(settings) {
          __publicField(this, "state");
          // Deprecated in favor of type/message.
          __publicField(this, "lastError");
          __publicField(this, "lastErrorType");
          __publicField(this, "lastErrorMessage");
          __publicField(this, "lastHttpStatus");
          __publicField(this, "lastCorrelationId");
          __publicField(this, "lastIsBreakingTooManyRequestFlow");
          __publicField(this, "startTime");
          __publicField(this, "isDisposed");
          __publicField(this, "timeAtFirstCanPlay");
          __publicField(this, "settings");
          __publicField(this, "streamController");
          __publicField(this, "videoElement");
          __publicField(this, "initialPlaybackQuality");
          __publicField(this, "_events");
          __publicField(this, "_parser");
          __publicField(this, "_sessionIndex");
          __publicField(this, "_mediaSource");
          __publicField(this, "_decryptor");
          this.isDisposed = false;
          this.settings = {
            ...defaultSettings,
            ...settings || {}
          };
          this._events = new EventGroup(this);
          this.reset();
        }
        static supportsDecryption() {
          return hasCryptoSupport();
        }
        /** Disposes dashling. */
        dispose() {
          if (!this.isDisposed) {
            this.isDisposed = true;
            this._events.dispose();
            this.reset();
            this._decryptor && this._decryptor.dispose();
          }
        }
        /** Loads a given video. */
        load(videoElement, url) {
          this.reset();
          this._sessionIndex = ++_sessionCount;
          this.startTime = timingApi6.now();
          this._setState(1 /* initializing */);
          this.videoElement = videoElement;
          this._initializeManifest(url);
        }
        getAvgBandwidthInBps() {
          return this.streamController ? this.streamController.getAvgBandwidthInBps() : void 0;
        }
        /** Resets the dashling state. */
        reset() {
          this.timeAtFirstCanPlay = null;
          this.startTime = null;
          this.lastError = null;
          this.initialPlaybackQuality = null;
          if (this.streamController) {
            this.streamController.dispose();
          }
          this.streamController = null;
          if (this._parser) {
            this._parser.dispose();
          }
          this._parser = null;
          if (this.videoElement) {
            this.settings.manifest = null;
            try {
              this.videoElement.pause();
            } catch (e) {
            }
          }
          this.videoElement = null;
          this._mediaSource = null;
          this._setState(0 /* idle */);
        }
        /** Abort all downloads and clear all buffers, useful if you want to reset and re-download */
        /** In case when resetAudioStreamOnly is set to true, abort all downloads and clear buffer only for audio fragments.*/
        resetStreams(resetAudioStreamOnly) {
          if (this.streamController) {
            this.streamController.reset(resetAudioStreamOnly);
          }
        }
        getRemainingBuffer() {
          return this.streamController ? this.streamController.getRemainingBuffer() : 0;
        }
        getBufferRate() {
          return this.streamController ? this.streamController.getBufferRate() : 0;
        }
        getPlayingQuality(streamType) {
          return this.streamController ? this.streamController.getPlayingQuality(streamType) : this.settings.targetQuality[streamType];
        }
        getBufferingQuality(streamType) {
          return this.streamController ? this.streamController.getBufferingQuality(streamType) : this.settings.targetQuality[streamType];
        }
        getMaxQuality(streamType) {
          if (!this.settings.manifest) {
            return 0;
          }
          const streams = this.settings.manifest.streams;
          const stream = streams[streamType]?.[0];
          return stream ? stream.qualities.length - 1 : 0;
        }
        /**
         * Gets metadata for all available audio tracks.
         * @returns Array of audio track metadata, or empty array if no audio tracks
         */
        getAvailableAudioTracks() {
          return this.streamController?.getAvailableAudioTracks() ?? [];
        }
        /**
         * Gets the index of the currently selected audio track.
         * @returns Current audio track index, or 0 if not initialized
         */
        getCurrentAudioTrack() {
          return this.streamController?.getCurrentAudioTrack() ?? 0;
        }
        /**
         * Switches to a different audio track by index.
         * This causes a brief playback interruption while the new audio loads.
         * @param index - Index of the audio track to switch to
         */
        switchAudioTrack(index) {
          this.streamController?.switchAudioTrack(index);
        }
        getInitialPlaybackQuality() {
          if (!this.initialPlaybackQuality) {
            this.initialPlaybackQuality = this.streamController.getInitialPlaybackQuality();
          }
          return this.initialPlaybackQuality;
        }
        _setState(state, errorType, errorMessage, httpStatus, correlationId, isBreakingTooManyRequestFlow) {
          if (!this.isDisposed && this.state !== state) {
            this.state = state;
            this.lastErrorType = errorType;
            this.lastErrorMessage = errorMessage;
            this.lastHttpStatus = httpStatus;
            this.lastCorrelationId = correlationId;
            this.lastIsBreakingTooManyRequestFlow = isBreakingTooManyRequestFlow;
            this.lastError = errorType ? `${errorType} ${errorMessage ? `(${errorMessage})` : ""}` : null;
            if (state === -1 /* error */ && this.streamController) {
              this.streamController.dispose();
              this.streamController = null;
            }
            if (!this.timeAtFirstCanPlay && (state === 7 /* playing */ || state === 8 /* paused */)) {
              this.timeAtFirstCanPlay = timingApi6.now() - this.startTime;
            }
            this._events.raise("sessionStateChange", {
              state,
              errorType,
              errorMessage,
              httpStatus
            });
            if (this.videoElement) {
              switch (state) {
                case 1 /* initializing */:
                  if (!this.settings.manifest) {
                    EventGroup.raise(this.videoElement, "sourceset", null);
                  }
                  break;
                case 6 /* buffering */:
                  EventGroup.raise(this.videoElement, "waiting", null);
                  break;
                case 3 /* aeskeyfetched */:
                  EventGroup.raise(this.videoElement, "aeskeyfetched", null);
                  break;
                case 2 /* manifestFetched */:
                  EventGroup.raise(this.videoElement, "manifestfetched", null);
                  break;
                case 7 /* playing */:
                  EventGroup.raise(this.videoElement, "playing", null);
                  break;
                case 9 /* missingSegmentDetected */:
                  EventGroup.raise(this.videoElement, "missingsegmentdetected", null);
                  break;
                case 4 /* mediaSourceInitStarted */:
                  EventGroup.raise(this.videoElement, "mediasourceinitstarted", null);
                  break;
                case 5 /* mediaSourceInitialized */:
                  EventGroup.raise(this.videoElement, "mediasourceinitialized", null);
                  break;
                case 10 /* playerStallDetected */:
                  EventGroup.raise(this.videoElement, "playerstalldetected", null);
                  break;
                case -1 /* error */:
                case -2 /* disconnected */:
                  EventGroup.raise(this.videoElement, "error", null);
                  break;
              }
            }
          }
        }
        _initializeMediaSource(videoElement) {
          const self = this;
          const sessionIndex = self._sessionIndex;
          try {
            const mediaSource = new MediaSource();
            const _onOpened = () => {
              mediaSource.removeEventListener("sourceopen", _onOpened);
              if (self._sessionIndex === sessionIndex) {
                self._mediaSource = mediaSource;
                self._setState(5 /* mediaSourceInitialized */);
                self._tryStart();
              }
            };
            self._setState(4 /* mediaSourceInitStarted */);
            mediaSource.addEventListener("sourceopen", _onOpened, false);
            videoElement.src = URL.createObjectURL(mediaSource);
          } catch (e) {
            self._setState(-1 /* error */, "mediaSourceInit", e.message);
          }
        }
        _isDataEncrypted() {
          const manifestStreams = this.settings && this.settings.manifest && this.settings.manifest.streams ? this.settings.manifest.streams : null;
          if (manifestStreams) {
            for (const streams of Object.values(manifestStreams)) {
              for (const stream of streams) {
                if (stream.contentProtection && stream.contentProtection.keySystemUri) {
                  return true;
                }
              }
            }
          }
          return false;
        }
        _initializeManifest(url) {
          const sessionIndex = this._sessionIndex;
          const onParserSuccess = (manifest) => {
            if (this._sessionIndex === sessionIndex && this.state !== -1 /* error */) {
              this.settings.manifest = manifest;
              this._setState(2 /* manifestFetched */);
              if (this._isDataEncrypted()) {
                this._initializeDecryptor();
              } else {
                if (this.settings.publishTelemetryInfo) {
                  this.settings.publishTelemetryInfo({
                    isNoEncryptionCDNPlayback: this.settings.NoEncryptionCDNPlayback,
                    isServerSideFallback: !this.settings.NoEncryptionCDNPlayback
                  });
                }
                this._initializeMediaSource(this.videoElement);
              }
            }
          };
          const onParserError = (errorType, errorMessage, httpStatus, correlationId) => {
            if (this._sessionIndex === sessionIndex) {
              this._setState(
                errorType === "networkDisconnected" ? -2 /* disconnected */ : -1 /* error */,
                errorType,
                errorMessage,
                httpStatus,
                correlationId
              );
            }
          };
          if (this.settings.manifest) {
            onParserSuccess(this.settings.manifest);
          } else {
            const parser = this._parser = new ManifestParser(this.settings);
            parser.parse(url, onParserSuccess, onParserError);
          }
        }
        _initializeDecryptor() {
          const manifestStreams = this.settings && this.settings.manifest && this.settings.manifest.streams ? this.settings.manifest.streams : null;
          const _onFailure = (err) => {
            switch (err.step) {
              case "keyfetch":
                this._setState(
                  -1 /* error */,
                  "aesKeyFetchError",
                  // Work item #2905481: Remove @typescript-eslint/no-non-null-assertion overrides
                  // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                  err.request.statusCode,
                  // Work item #2905481: Remove @typescript-eslint/no-non-null-assertion overrides
                  // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                  err.request.httpStatus,
                  // Work item #2905481: Remove @typescript-eslint/no-non-null-assertion overrides
                  // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                  err.request.correlationId
                );
                break;
              case "init":
                this._setState(
                  -1 /* error */,
                  "webcryptoInitError",
                  getDecryptorErrorString(err, this.settings)
                );
                break;
            }
          };
          const _onSuccess = (importedKey, contentProtection) => {
            let keyImported = false;
            for (const streams of Object.values(manifestStreams)) {
              for (const stream of streams) {
                if (stream.contentProtection && stream.contentProtection.keySystemUri === contentProtection.keySystemUri && stream.contentProtection.keyUri === contentProtection.keyUri && !stream.importedKey) {
                  stream.importedKey = importedKey;
                  keyImported = true;
                }
              }
            }
            if (keyImported) {
              tryInitMediaSource();
            }
          };
          const tryInitMediaSource = () => {
            for (const streams of Object.values(manifestStreams)) {
              for (const stream of streams) {
                if (stream.contentProtection && !stream.importedKey) {
                  return;
                }
              }
            }
            this._initializeMediaSource(this.videoElement);
          };
          let waitForDecryptorInit = false;
          if (manifestStreams) {
            const uniqueContentProtection = [];
            try {
              for (const streams of Object.values(manifestStreams)) {
                for (const stream of streams) {
                  if (stream.contentProtection && stream.contentProtection.keyUri) {
                    const isAlreadyHandled = uniqueContentProtection && uniqueContentProtection.some((element) => {
                      return element.keyUri === stream.contentProtection.keyUri;
                    });
                    if (!isAlreadyHandled) {
                      if (!this._decryptor) {
                        this._decryptor = new Decryptor(this.settings);
                        this._events.on(this._decryptor, "sessionStateChange", (ev) => {
                          this._setState(ev.state, ev.errorType, ev.errorMessage, ev.httpStatus, ev.correlationId);
                        });
                      }
                      if (this.settings.isDecryptorV2Enabled) {
                        this._decryptor.initV2(stream.contentProtection, _onFailure);
                      } else {
                        waitForDecryptorInit = true;
                        this._decryptor.init(stream.contentProtection, _onSuccess, _onFailure);
                      }
                      uniqueContentProtection.push(stream.contentProtection);
                    }
                  }
                }
              }
            } catch (e) {
              this._setState(-1 /* error */, "webcryptoInitError");
              return;
            }
            if (!waitForDecryptorInit) {
              this._initializeMediaSource(this.videoElement);
            }
          }
        }
        _tryStart() {
          const mediaSource = this._mediaSource;
          const videoElement = this.videoElement;
          const settings = this.settings;
          if (!this.isDisposed && this.state !== -1 /* error */ && mediaSource && videoElement && settings.manifest) {
            mediaSource.duration = settings.manifest.mediaDuration;
            const streamController = new StreamController(videoElement, mediaSource, settings, this._decryptor);
            this.streamController = streamController;
            this._events.on(streamController, "sessionStateChange", (ev) => {
              this._setState(
                ev.state,
                ev.errorType,
                ev.errorMessage,
                ev.httpStatus,
                ev.correlationId,
                ev.isBreakingTooManyRequestFlow
              );
            });
            streamController.start();
          }
        }
      };
    }
  });

  // dashling/DashlingMonitor.ts
  function _qs(selector, parentElement) {
    return (parentElement || document).querySelector(selector);
  }
  function _qsa(selector) {
    return document.querySelectorAll(selector);
  }
  function _ce(tag, className, text, parentEl) {
    const el = document.createElement(tag);
    className && (el.className = className);
    text && (el.textContent = text);
    parentEl && parentEl.appendChild(el);
    return el;
  }
  function _round(value, decimals, padded) {
    let formatted = String(parseFloat(value.toFixed(decimals)));
    if (padded) {
      if (formatted.indexOf(".") < 0) {
        formatted += ".";
      }
      while (formatted.indexOf(".") !== formatted.length - 3) {
        formatted += "0";
      }
    }
    return formatted;
  }
  function _formatBandwidth(bytesPerSecond) {
    const bitsPerKilobit = 1e3;
    const bitsPerMegabit = bitsPerKilobit * bitsPerKilobit;
    const bitsPerSecond = bytesPerSecond * 8;
    if (bitsPerSecond < bitsPerKilobit) {
      return bitsPerSecond + " bps";
    } else if (bitsPerSecond < bitsPerMegabit) {
      return _round(bitsPerSecond / bitsPerKilobit, 2, 2) + " kbps";
    } else {
      return _round(bitsPerSecond / bitsPerMegabit, 2, 2) + " mbps";
    }
  }
  function _toggleClass(element, className, isEnabled) {
    if (!element) {
      return;
    }
    const classList = element.classList;
    if (isEnabled === void 0) {
      classList.toggle(className);
    } else if (isEnabled) {
      classList.add(className);
    } else {
      classList.remove(className);
    }
  }
  var _instance, timingApi7, DashlingMonitor;
  var init_DashlingMonitor = __esm({
    "dashling/DashlingMonitor.ts"() {
      init_DashlingEnums();
      init_EventGroup();
      _instance = 0;
      timingApi7 = typeof performance !== "undefined" && typeof performance.now === "function" ? performance : Date;
      DashlingMonitor = class {
        constructor() {
          __publicField(this, "id");
          __publicField(this, "isActive");
          __publicField(this, "isVisible");
          __publicField(this, "element");
          __publicField(this, "subElements");
          __publicField(this, "_dataContext");
          __publicField(this, "_interval");
          __publicField(this, "_videoElement");
          __publicField(this, "_dashling");
          __publicField(this, "_events");
          __publicField(this, "_updateSeekBar", () => {
            const { _videoElement: video, subElements } = this;
            if (video && subElements) {
              const percentage = 100 * video.currentTime / video.duration + "%";
              subElements.audioSeekBar.style.left = percentage;
              subElements.videoSeekBar.style.left = percentage;
            }
          });
          this.id = `DashMonitorView-${_instance++}`;
          this.isActive = false;
          this.isVisible = true;
          this._dataContext = null;
          this._videoElement = null;
          this._interval = 0;
          this._dashling = null;
          this.element = null;
          this.subElements = null;
          this.reset();
        }
        dispose() {
          const self = this;
          if (self._interval) {
            clearInterval(self._interval);
            self._interval = 0;
          }
          if (self._events) {
            self._events.dispose();
          }
          if (self._videoElement) {
            self._videoElement = null;
          }
          if (self._dashling) {
            self._dashling = null;
          }
        }
        attachTo(element) {
          const div = _ce("div");
          div.innerHTML = this.renderHtml();
          if (this.element) {
            element.replaceChild(div.firstChild, this.element);
          } else {
            element.appendChild(div.firstChild);
          }
          this.activate();
        }
        observe(dashling, videoElement) {
          const self = this;
          if (self._events) {
            self._events.dispose();
          }
          self._events = new EventGroup(self);
          if (videoElement) {
            self._videoElement = videoElement;
            self._events.onAll(videoElement, {
              timeupdate: self._updateSeekBar,
              seeking: self._updateSeekBar
            });
          }
          if (dashling) {
            self._dashling = dashling;
            self._events.on(dashling, "sessionStateChange", self._onSessionChanged);
            self._onSessionChanged();
          }
        }
        reset() {
          this._dataContext = this._createContext();
          if (this.element) {
            this.attachTo(this.element.parentElement);
          }
        }
        setVisibility(isVisible) {
          if (isVisible !== this.isVisible) {
            this.isVisible = isVisible;
            if (this.isActive) {
              this._update();
            }
          }
        }
        setDataContext(dataContext) {
          this._dataContext = dataContext;
          this._update();
        }
        renderHtml() {
          const html = `<div id="${this.id}" class="c-DashMonitor"><ul class="streamMetrics"></ul><div class="audio streamData"><span class="streamTitle">Audio</span><ul class="streamMetrics"></ul><div class="traffic"><div class="qualities"></div><div class="seekContainer"><div class="seekBar"></div></div></div></div><div class="video streamData"><span class="streamTitle">Video</span><ul class="streamMetrics"></ul><div class="traffic"><div class="qualities"></div><div class="seekContainer"><div class="seekBar"></div></div></div></div><div class="key"><div class="keyItem"><div class="keyBox waiting"></div><span>Waiting for response</span></div><div class="keyItem"><div class="keyBox downloading"></div><span>Receiving bytes</span></div><div class="keyItem"><div class="keyBox downloaded"></div><span>Downloaded</span></div><div class="keyItem"><div class="keyBox appending"></div><span>Appending</span></div><div class="keyItem"><div class="keyBox appended"></div><span>Appended</span></div><div class="keyItem"><div class="keyBox error"></div><span>Error</span></div><div><button id ="diagnosticButton">Copy Diagnostics</button><input id ="infos" style="border: none; background: transparent; color: transparent"/></div></div>`;
          return html;
        }
        activate() {
          const element = this.element = _qs("#" + this.id);
          this.subElements = {
            metrics: _qs(".streamMetrics", element),
            audioElement: _qs(".audio"),
            audioMetrics: _qs(".audio .streamMetrics", element),
            audioQualities: _qs(".audio .qualities", element),
            audioSeekBar: _qs(".audio .seekBar", element),
            videoElement: _qs(".video"),
            videoMetrics: _qs(".video .streamMetrics", element),
            videoQualities: _qs(".video .qualities", element),
            videoSeekBar: _qs(".video .seekBar", element),
            key: _qs(".key")
          };
          const button = _qs("#diagnosticButton");
          button.onclick = () => {
            this.copyDiagnosticsInfo();
          };
          this.isActive = true;
          this._update();
        }
        deactivate() {
          this.subElements = null;
          this.isActive = false;
        }
        copyDiagnosticsInfo() {
          let metricsTitle = _qsa(".streamMetrics .metricTitle");
          let metricsVal = _qsa(".streamMetrics .metricValue");
          const genInfos = this._appendInfo(metricsTitle, metricsVal);
          metricsTitle = _qsa(".audio .streamMetrics .metricTitle");
          metricsVal = _qsa(".audio .streamMetrics .metricValue");
          const audioInfo = this._appendInfo(metricsTitle, metricsVal);
          metricsTitle = _qsa(".video .streamMetrics .metricTitle");
          metricsVal = _qsa(".video .streamMetrics .metricValue");
          const videoInfo = this._appendInfo(metricsTitle, metricsVal);
          const diagnosticInfo = { GeneralInfo: genInfos, Audio: audioInfo, Video: videoInfo };
          const infoNode = document.getElementById("infos");
          infoNode.value = JSON.stringify(diagnosticInfo);
          infoNode.select();
          document.execCommand("copy");
          alert("Diagnostic Information Copied to Clipboard");
          infoNode.setSelectionRange(0, 0);
          infoNode.blur();
        }
        _appendInfo(titles, vals) {
          const infos = {};
          for (let i = 0; i < titles.length; i++) {
            const title = titles[i];
            const val = vals[i];
            infos[title.innerText] = val.innerText;
          }
          return infos;
        }
        _onSessionChanged() {
          const self = this;
          const dashling = self._dashling;
          const state = dashling.state;
          if (state === -1 /* error */ || state === 0 /* idle */) {
            clearInterval(self._interval);
            self._interval = 0;
            self.setDataContext(self._getStats(dashling));
          } else if (dashling.state > 0 /* idle */ && !self._interval) {
            self._interval = setInterval(() => {
              if (self.isVisible) {
                self.setDataContext(self._getStats(dashling));
              }
            }, 100);
          }
        }
        _update() {
          const dataContext = this._dataContext;
          const isStarted = dataContext.state !== void 0 && !!this._dashling && dataContext.state !== 0 /* idle */;
          if (this.isActive) {
            const subElements = this.subElements;
            _toggleClass(this.element, "isVisible", isStarted && this.isVisible);
            this._updateMetrics(subElements.metrics, dataContext.metrics);
            const streams = dataContext && dataContext.streams;
            const audio = streams && streams.audio || {};
            const video = streams && streams.video || {};
            _toggleClass(subElements.audioElement, "isVisible", !!(audio.metrics || audio.qualities));
            _toggleClass(subElements.videoElement, "isVisible", !!(video.metrics || video.qualities));
            _toggleClass(subElements.key, "isVisible", !!(audio.qualities || video.qualities));
            this._updateMetrics(subElements.audioMetrics, audio.metrics);
            this._updateQualities(subElements.audioQualities, audio.qualities);
            this._updateMetrics(subElements.videoMetrics, video.metrics);
            this._updateQualities(subElements.videoQualities, video.qualities);
          }
        }
        _updateMetrics(metricListElement, metrics) {
          _toggleClass(metricListElement, "isVisible", !!metrics);
          if (metrics) {
            const metricLookup = metricListElement._metricLookup = metricListElement._metricLookup || {};
            for (let i = 0; i < metrics.length; i++) {
              const metric = metrics[i];
              let metricElement = metricLookup[metric.title];
              if (!metricElement) {
                metricElement = _ce("li");
                metricElement.innerHTML = `<span class="metricTitle">` + metric.title + `</span><span class="metricValue"></span>`;
                _qs(".metricTitle", metricElement).textContent = metric.title;
                metricListElement.appendChild(metricElement);
                metricElement = metricLookup[metric.title] = _qs(".metricValue", metricElement);
              }
              metricElement.parentElement.className = metric ? "hasValue" : "";
              metricElement.textContent = metric.value;
            }
          }
        }
        _updateQualities(qualityListElement, qualities) {
          _toggleClass(qualityListElement, "isVisible", !!qualities);
          if (qualities) {
            const qualityRowLookup = qualityListElement._qualityRowLookup = qualityListElement._qualityRowLookup || {};
            for (let qualityIndex = 0; qualityIndex < qualities.length; qualityIndex++) {
              const quality = qualities[qualityIndex];
              if (quality) {
                let qualityRow = qualityRowLookup[qualityIndex];
                if (!qualityRow) {
                  qualityRow = qualityRowLookup[qualityIndex] = _ce("div", "row");
                  _ce("div", "rowHeader", quality.title, qualityRow);
                  _ce("div", "rowFragments", null, qualityRow);
                  qualityRow.qualityIndex = quality.index;
                  let child = qualityListElement.firstElementChild;
                  while (child) {
                    if (quality.index > Number(child.qualityIndex)) {
                      qualityListElement.insertBefore(qualityRow, child);
                      break;
                    }
                    child = child.nextElementSibling;
                  }
                  if (!qualityRow.parentNode) {
                    qualityListElement.appendChild(qualityRow);
                  }
                }
                this._updateFragments(_qs(".rowFragments", qualityRow), quality.fragments);
              }
            }
          }
        }
        _updateFragments(fragmentListElement, fragments) {
          _toggleClass(fragmentListElement, "isVisible", !!fragments);
          if (fragments) {
            const fragmentListLookup = fragmentListElement._fragmentListLookup = fragmentListElement._fragmentListLookup || {};
            const newFragmentListLookup = {};
            const videoDuration = this._dataContext.duration;
            for (let fragmentIndex = 0; fragmentIndex < fragments.length; fragmentIndex++) {
              const fragment = fragments[fragmentIndex];
              let fragmentElement = fragmentListLookup[fragment.index];
              if (!fragmentElement) {
                fragmentElement = _ce("div", "rowRequest", null, fragmentListElement);
                fragmentElement.style.left = 100 * fragment.start / videoDuration + "%";
                fragmentElement.style.width = 100 * fragment.length / videoDuration + "%";
              } else {
                delete fragmentListLookup[fragment.index];
              }
              newFragmentListLookup[fragment.index] = fragmentElement;
              fragmentElement.className = "rowRequest " + fragment.state;
            }
            fragmentListElement._fragmentListLookup = newFragmentListLookup;
            for (const i in fragmentListLookup) {
              if (fragmentListLookup[i]) {
                fragmentListElement.removeChild(fragmentListLookup[i]);
              }
            }
          }
        }
        _createContext() {
          return {
            state: 0 /* idle */,
            metrics: [],
            streams: {
              audio: null,
              video: null
            },
            duration: 0
          };
        }
        _getStats(player) {
          const context = this._createContext();
          const controller = player.streamController;
          const manifest = player.settings.manifest;
          context.state = player.state;
          context.metrics.push(
            {
              title: "State",
              value: DashlingSessionState[player.state]
            },
            {
              title: "Last error",
              value: player.lastError
            },
            {
              title: "Load",
              value: (player.timeAtFirstCanPlay || timingApi7.now() - (player.startTime || 0)) + " ms"
            }
          );
          if (manifest && controller) {
            context.duration = manifest.mediaDuration;
            const additionalInfo = player.settings.getDiagnosticInfo ? player.settings.getDiagnosticInfo() : null;
            const timeUntilStall = controller ? controller.getTimeUntilUnderrun() : 0;
            context.metrics.push(
              {
                title: "Manifest",
                value: manifest && manifest.request && manifest.request.timeAtLastByte ? manifest.request.timeAtLastByte + " ms" : ""
              },
              {
                title: "Stalls",
                value: String(controller.stalls) || ""
              },
              {
                title: "Recovery time",
                value: ""
              },
              {
                title: "Stall chance",
                value: ""
              },
              {
                title: "Buffer rate",
                value: _round(player.getBufferRate(), 2, 2) + " s/s"
              },
              {
                title: "Buffer left",
                value: _round(player.getRemainingBuffer(), 2, 2) + " s"
              },
              {
                title: "Time until stall",
                value: timeUntilStall < Number.MAX_VALUE ? _round(timeUntilStall, 2, 2) + " s" : ""
              },
              {
                title: "PlaybackSessionId",
                value: player.settings.playbackSessionId
              },
              {
                title: "Transcode Type",
                value: String(additionalInfo ? additionalInfo.transcodeType : "")
              },
              {
                title: "Fallback Count",
                value: String(additionalInfo ? additionalInfo.fallbackCount : "")
              }
            );
            for (const stream of controller.streams) {
              const metrics = [];
              const qualities = [];
              metrics.push({
                title: "Quality",
                value: String(stream.qualityIndex)
              });
              let val = stream.requestManager.waitTimes.average;
              metrics.push({
                title: "Avg wait",
                value: val ? _round(val, 2) + " ms" : null
              });
              val = stream.requestManager.receiveTimes.average;
              metrics.push({
                title: "Avg receive",
                value: val ? _round(val, 2) + " ms" : null
              });
              val = stream.requestManager.bytesPerSeconds.average;
              metrics.push({
                title: "Avg bandwidth",
                value: val ? _formatBandwidth(val) : null
              });
              for (let fragmentIndex = 0; fragmentIndex < stream.fragments.length; fragmentIndex++) {
                const fragment = stream.fragments[fragmentIndex];
                if (fragment.activeRequest) {
                  const qualityIndex = fragment.qualityIndex;
                  let contextQuality = qualities[qualityIndex];
                  if (!contextQuality) {
                    contextQuality = qualities[qualityIndex] = {
                      title: fragment.qualityId,
                      index: qualityIndex,
                      fragments: []
                    };
                  }
                  const state = fragment.state === 1 /* downloading */ && fragment.activeRequest.timeAtFirstByte === -1 ? "waiting" : DashlingRequestState[fragment.state] || "";
                  contextQuality.fragments.push({
                    index: fragmentIndex,
                    state,
                    start: fragment.time.startSeconds,
                    length: fragment.time.lengthSeconds
                  });
                }
              }
              context.streams[stream.streamType] = {
                metrics,
                qualities
              };
            }
          }
          return context;
        }
      };
    }
  });

  // dashling/utils/getPersistedBandwidth.ts
  function getPersistedBandwidth() {
    const storage = new Storage(STREAM_STORAGE_PREFIX);
    const storedValue = storage.getItem(BANDWIDTH_LOCAL_STORAGE_KEY);
    if (storedValue === void 0) {
      return void 0;
    }
    const parsedValue = parseFloat(storedValue);
    if (!isNaN(parsedValue) && parsedValue > 0) {
      return parsedValue;
    }
    return void 0;
  }
  var init_getPersistedBandwidth = __esm({
    "dashling/utils/getPersistedBandwidth.ts"() {
      init_Storage();
    }
  });

  // dashling/index.ts
  var dashling_exports = {};
  __export(dashling_exports, {
    Dashling: () => Dashling,
    DashlingMonitor: () => DashlingMonitor,
    DashlingRequestState: () => DashlingRequestState,
    DashlingSessionState: () => DashlingSessionState,
    VideoElementError: () => VideoElementError,
    createDefaultDownloadEstimator: () => createDefaultDownloadEstimator,
    defaultSafeBufferSeconds: () => defaultSafeBufferSeconds,
    defaultSettings: () => defaultSettings,
    defaultTargetQuality: () => defaultTargetQuality,
    fromText: () => fromText,
    getPersistedBandwidth: () => getPersistedBandwidth,
    selectQuality: () => selectQuality
  });
  var init_dashling = __esm({
    "dashling/index.ts"() {
      init_Dashling();
      init_DashlingEnums();
      init_DashlingMonitor();
      init_Manifest();
      init_Settings();
      init_SettingsConstants();
      init_selectQuality();
      init_getPersistedBandwidth();
    }
  });

  // shims/empty.ts
  var empty_exports = {};
  __export(empty_exports, {
    default: () => empty_default
  });
  var empty_default;
  var init_empty = __esm({
    "shims/empty.ts"() {
      empty_default = {};
    }
  });

  // index.ts
  var index_exports = {};
  __export(index_exports, {
    createLeanPlayerCore: () => createLeanPlayerCore,
    dashlingPlaybackEngineDefinition: () => dashlingPlaybackEngineDefinition,
    progressivePlaybackEngineDefinition: () => progressivePlaybackEngineDefinition
  });

  // shims/uuid.ts
  function v4() {
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
      const r = Math.random() * 16 | 0;
      const v = c === "x" ? r : r & 3 | 8;
      return v.toString(16);
    });
  }

  // shims/LeanPlayer.resx.ts
  var strings = {
    videoNotSupported: "Your browser doesn't support video.",
    videoBuffering: "If playback doesn't resume shortly, try re-opening the video.",
    videoLoadingSlow: "If playback doesn't begin shortly, try re-opening the video.",
    videoCodecNotSupported: "OneDrive doesn't support playing this video",
    playbackError: "An error occurred during video playback",
    networkError: "A network error occurred while loading the video",
    decodeError: "This video appears to be corrupted.",
    unknownError: "An unexpected error occurred attempting to play your video.",
    trackLabel: "Track {0}"
  };
  var LeanPlayer_resx_default = strings;

  // shims/utils.ts
  var videoFeedbackMs = 1e4;
  var videoStart = 0;
  function isValidVideoUrl(url) {
    if (!url) return false;
    try {
      const parsed = new URL(url);
      return ["http:", "https:", "blob:"].includes(parsed.protocol);
    } catch {
      return false;
    }
  }

  // core/LeanPlayerError.ts
  var LeanPlayerError = class _LeanPlayerError extends Error {
    constructor(options) {
      super(options.message ?? options.code);
      __publicField(this, "code");
      __publicField(this, "feedbackMessage");
      Object.setPrototypeOf(this, _LeanPlayerError.prototype);
      this.name = "LeanPlayerError";
      this.code = options.code;
      this.feedbackMessage = options.feedbackMessage;
    }
  };

  // shims/LeanPlayerErrorCodes.ts
  var MEDIA_ERR_SRC_NOT_SUPPORTED = "MEDIA_ERR_SRC_NOT_SUPPORTED";
  var MEDIA_ERR_NETWORK = "MEDIA_ERR_NETWORK";
  var MEDIA_ERR_DECODE = "MEDIA_ERR_DECODE";
  var VIDEO_ELEMENT_ERROR = "VIDEO_ELEMENT_ERROR";
  var ENGINE_FACTORY_ERROR = "ENGINE_FACTORY_ERROR";
  var ENGINE_INIT_ERROR = "ENGINE_INIT_ERROR";
  var WAIT_TIMEOUT = "WAIT_TIMEOUT";
  var SHOWED_ERROR_FEEDBACK = "SHOWED_ERROR_FEEDBACK";
  var SEEK_TOO_SLOW = "SEEK_TOO_SLOW";
  var SEGMENT_BUFFER_INTERRUPTION = "SEGMENT_BUFFER_INTERRUPTION";

  // core/createLeanPlayerCore.ts
  var MIN_BUFFER_DURATION_MS = 100;
  var SEEK_POSITION_TOLERANCE_SECONDS = 0.5;
  var SEEK_PERFORMANCE_THRESHOLD_MS = 1e3;
  var SEGMENT_DURATION_MS = 6e4;
  var LeanPlayerCore = class {
    constructor(options) {
      __publicField(this, "_options");
      __publicField(this, "_hostElement");
      // Video element and ttml overlay
      __publicField(this, "_videoElement");
      __publicField(this, "_ttmlElement");
      // State
      __publicField(this, "_playing", false);
      __publicField(this, "_videoLoaded", false);
      __publicField(this, "_feedback");
      __publicField(this, "_currentTime", 0);
      __publicField(this, "_duration", 0);
      __publicField(this, "_volume", 1);
      __publicField(this, "_muted", false);
      // Refs for tracking
      __publicField(this, "_playbackSession", v4());
      __publicField(this, "_startTime", 0);
      __publicField(this, "_manifestStartTime");
      __publicField(this, "_manifestEndTime");
      __publicField(this, "_playerBundleLoadStartTime");
      __publicField(this, "_playerBundleLoadEndTime");
      __publicField(this, "_waitStartTime", 0);
      __publicField(this, "_waitTimeoutHandle");
      // Tracking for segments and seeks
      __publicField(this, "_seekTarget");
      __publicField(this, "_isSeeking", false);
      __publicField(this, "_lastSegmentStartTime", -1);
      __publicField(this, "_bufferCount", 0);
      __publicField(this, "_segmentTimeoutHandle");
      // Engine infrastructure
      __publicField(this, "_currentEngine");
      __publicField(this, "_initializationAbortController");
      // Cleanup
      __publicField(this, "_destroyed", false);
      // Event handlers mapping for setup/cleanup
      __publicField(this, "_eventHandlers");
      __publicField(this, "_handleLoadedData", (event) => {
        this._videoLoaded = true;
        this._options.onVideoLoaded?.();
        this._options.onLoadedData?.(event);
        const now = performance.now();
        if (this._options.onLoadSuccess) {
          const telemetry = {
            componentRenderStartTime: this._startTime,
            manifestStartTime: this._manifestStartTime,
            manifestEndTime: this._manifestEndTime,
            playerBundleLoadStartTime: this._playerBundleLoadStartTime,
            playerBundleLoadEndTime: this._playerBundleLoadEndTime,
            loadTime: now,
            playbackId: this._playbackSession,
            videoLength: this._videoElement.duration || this._duration
          };
          this._options.onLoadSuccess(telemetry);
        }
      });
      __publicField(this, "_handlePlay", (event) => {
        this._setPlaying(true);
        this._options.onPlay?.(event);
      });
      __publicField(this, "_handlePause", (event) => {
        this._setPlaying(false);
        this._onPauseSegmentTracking();
        this._options.onPause?.(event);
      });
      __publicField(this, "_handlePlaying", () => {
        this._setFeedback(void 0);
        this._onPlayingSegmentTracking();
        if (this._waitTimeoutHandle) {
          clearTimeout(this._waitTimeoutHandle);
          this._waitTimeoutHandle = void 0;
        }
      });
      __publicField(this, "_handleEnded", (event) => {
        this._setPlaying(false);
        this._onPauseSegmentTracking();
        this._options.onEnded?.(event);
      });
      __publicField(this, "_handleTimeUpdate", () => {
        this._currentTime = this._videoElement.currentTime;
        this._options.onTimeUpdate?.(this._currentTime);
        const wasSeeking = this._checkSeekComplete();
        if (this._waitStartTime > 0) {
          const bufferDuration = performance.now() - this._waitStartTime;
          if (bufferDuration > MIN_BUFFER_DURATION_MS && !wasSeeking) {
            this._bufferCount++;
          }
          this._waitStartTime = 0;
        }
        if (this._feedback) {
          this._setFeedback(void 0);
        }
      });
      __publicField(this, "_handleDurationChange", () => {
        this._duration = this._videoElement.duration;
        this._options.onDurationChange?.(this._duration);
      });
      __publicField(this, "_handleVolumeChange", () => {
        const newVolume = this._videoElement.volume;
        const newMuted = this._videoElement.muted;
        if (this._volume !== newVolume) {
          this._volume = newVolume;
          this._options.onVolumeChange?.(this._volume);
        }
        if (this._muted !== newMuted) {
          this._muted = newMuted;
          this._options.onMutedChange?.(this._muted);
        }
      });
      __publicField(this, "_handleWaiting", () => {
        this._waitStartTime = performance.now();
        this._waitTimeoutHandle = setTimeout(() => {
          if (this._playing) {
            const waitDuration = performance.now() - this._waitStartTime;
            const feedbackMessage = this._videoElement.currentTime > 0 ? LeanPlayer_resx_default.videoBuffering : LeanPlayer_resx_default.videoLoadingSlow;
            const waitError = new LeanPlayerError({
              code: WAIT_TIMEOUT,
              message: `Buffering wait exceeded timeout after ${Math.round(waitDuration)}ms`,
              feedbackMessage
            });
            this._setFeedbackFromError(waitError);
          }
        }, videoFeedbackMs);
      });
      this._options = options;
      this._hostElement = options.hostElement;
      this._eventHandlers = [
        ["loadeddata", this._handleLoadedData],
        ["play", this._handlePlay],
        ["pause", this._handlePause],
        ["playing", this._handlePlaying],
        ["ended", this._handleEnded],
        ["timeupdate", this._handleTimeUpdate],
        ["durationchange", this._handleDurationChange],
        ["volumechange", this._handleVolumeChange],
        ["waiting", this._handleWaiting]
      ];
      this._videoElement = document.createElement("video");
      this._ttmlElement = document.createElement("div");
      this._initializeDOM();
      this._setupEventListeners();
      if (options.loadPlayer) {
        this._startTime = performance.now();
        void this._initializeVideoSource();
      }
    }
    // Public API
    async play() {
      if (this._destroyed) {
        throw new Error("Player has been destroyed");
      }
      await this._videoElement.play();
    }
    pause() {
      if (this._destroyed) {
        throw new Error("Player has been destroyed");
      }
      if (this._playing) {
        this._videoElement.pause();
      }
    }
    seek(time) {
      if (this._destroyed) {
        throw new Error("Player has been destroyed");
      }
      this._waitStartTime = performance.now();
      this._isSeeking = true;
      this._seekTarget = time;
      this._videoElement.currentTime = time;
    }
    setOptions(options) {
      if (this._destroyed) {
        throw new Error("Player has been destroyed");
      }
      const prevOptions = this._options;
      this._options = options;
      this._updateDOMFromOptions(options);
      if (options.loadPlayer !== prevOptions.loadPlayer && options.loadPlayer || options.videoSource.id !== prevOptions.videoSource.id || options.engineFactory !== prevOptions.engineFactory) {
        if (this._initializationAbortController) {
          this._initializationAbortController.abort();
          this._initializationAbortController = void 0;
        }
        if (this._currentEngine) {
          this._currentEngine.destroy();
          this._currentEngine = void 0;
        }
        this._playbackSession = v4();
        this._startTime = performance.now();
        void this._initializeVideoSource();
      }
    }
    destroy() {
      if (this._destroyed) {
        return;
      }
      this._destroyed = true;
      if (this._initializationAbortController) {
        this._initializationAbortController.abort();
        this._initializationAbortController = void 0;
      }
      if (this._waitTimeoutHandle) {
        clearTimeout(this._waitTimeoutHandle);
      }
      if (this._segmentTimeoutHandle) {
        clearTimeout(this._segmentTimeoutHandle);
      }
      if (this._currentEngine) {
        this._currentEngine.destroy();
        this._currentEngine = void 0;
      }
      this._removeEventListeners();
      this._removeDOM();
    }
    isPlaying() {
      return this._playing;
    }
    isLoaded() {
      return this._videoLoaded;
    }
    getCurrentTime() {
      return this._currentTime;
    }
    getDuration() {
      return this._duration;
    }
    setVolume(volume) {
      if (this._destroyed) {
        throw new Error("Player has been destroyed");
      }
      this._videoElement.volume = Math.max(0, Math.min(1, volume));
    }
    getVolume() {
      return this._volume;
    }
    setMuted(muted) {
      if (this._destroyed) {
        throw new Error("Player has been destroyed");
      }
      this._videoElement.muted = muted;
    }
    getMuted() {
      return this._muted;
    }
    getVideoElement() {
      return this._videoElement;
    }
    getAudioTracks() {
      return this._currentEngine?.getAudioTracks?.();
    }
    getCurrentAudioTrack() {
      return this._currentEngine?.getCurrentAudioTrack?.();
    }
    setAudioTrack(index) {
      this._currentEngine?.setAudioTrack?.(index);
    }
    getTextTracks() {
      return this._currentEngine?.getTextTracks?.();
    }
    getCurrentTextTrack() {
      return this._currentEngine?.getCurrentTextTrack?.();
    }
    setTextTrack(index) {
      this._currentEngine?.setTextTrack?.(index);
    }
    getQualityLevels() {
      return this._currentEngine?.getQualityLevels?.();
    }
    getCurrentQualityLevel() {
      return this._currentEngine?.getCurrentQualityLevel?.();
    }
    setQualityLevel(index, disableAuto) {
      this._currentEngine?.setQualityLevel?.(index, disableAuto);
    }
    isAutoQualityEnabled() {
      return this._currentEngine?.isAutoQualityEnabled?.();
    }
    setAutoQuality(enabled) {
      this._currentEngine?.setAutoQuality?.(enabled);
    }
    _initializeDOM() {
      const computedPosition = window.getComputedStyle(this._hostElement).position;
      if (computedPosition === "static") {
        this._hostElement.style.position = "relative";
      }
      this._ttmlElement.style.position = "absolute";
      this._ttmlElement.style.top = "0";
      this._ttmlElement.style.left = "0";
      this._ttmlElement.style.right = "0";
      this._ttmlElement.style.bottom = "0";
      this._ttmlElement.style.pointerEvents = "none";
      this._updateDOMFromOptions(this._options);
      this._videoElement.textContent = LeanPlayer_resx_default.videoNotSupported;
      this._hostElement.appendChild(this._videoElement);
      this._hostElement.appendChild(this._ttmlElement);
    }
    _removeDOM() {
      this._hostElement.removeChild(this._videoElement);
      this._hostElement.removeChild(this._ttmlElement);
    }
    _setAttributeOrRemove(attr, value) {
      if (value !== void 0) {
        this._videoElement.setAttribute(attr, value);
      } else {
        this._videoElement.removeAttribute(attr);
      }
    }
    _updateDOMFromOptions(options) {
      this._videoElement.className = options.className || "";
      this._setAttributeOrRemove("aria-label", options.ariaLabel);
      this._setAttributeOrRemove("data-automationid", options.automationId);
      this._videoElement.height = options.videoSource.dimensions.height;
      this._videoElement.width = options.videoSource.dimensions.width;
      const booleanAttrs = [
        ["autoplay", options.autoPlay],
        ["controls", options.controls],
        ["disablepictureinpicture", options.disablePictureInPicture],
        ["disableremoteplayback", options.disableRemotePlayback],
        ["loop", options.loop],
        ["playsinline", options.playsInline]
      ];
      booleanAttrs.forEach(([attr, condition]) => {
        this._setAttributeOrRemove(attr, condition ? "" : void 0);
      });
      this._setAttributeOrRemove(
        "draggable",
        options.draggable !== void 0 ? String(options.draggable) : void 0
      );
      this._setAttributeOrRemove("preload", options.preload);
      this._setAttributeOrRemove("poster", options.poster);
      this._setAttributeOrRemove("crossorigin", options.crossOrigin);
      this._setAttributeOrRemove("controlslist", options.controlsList);
      if (options.ttmlElementClassName) {
        this._ttmlElement.className = options.ttmlElementClassName;
      }
    }
    _setupEventListeners() {
      this._eventHandlers.forEach(([event, handler]) => {
        this._videoElement.addEventListener(event, handler);
      });
    }
    _removeEventListeners() {
      this._eventHandlers.forEach(([event, handler]) => {
        this._videoElement.removeEventListener(event, handler);
      });
    }
    _setPlaying(value) {
      if (this._playing !== value) {
        this._playing = value;
        this._options.onPlayingChange?.(value);
      }
    }
    _setFeedback(value) {
      if (this._feedback !== value) {
        this._feedback = value;
        this._options.onFeedbackChange?.(value);
      }
    }
    _setFeedbackFromError(error) {
      this._options.reportTelemetry?.({
        action: "videoPlayback",
        name: "showedError",
        errorCode: SHOWED_ERROR_FEEDBACK,
        error,
        resultType: "Failure",
        playbackId: this._playbackSession
      });
      this._setFeedback(error.feedbackMessage);
    }
    // Seek tracking
    _checkSeekComplete() {
      if (!this._isSeeking || this._seekTarget === void 0) {
        return false;
      }
      const currentTime = this._videoElement.currentTime;
      if (Math.abs(currentTime - this._seekTarget) <= SEEK_POSITION_TOLERANCE_SECONDS) {
        const seekDuration = performance.now() - this._waitStartTime;
        const success = seekDuration < SEEK_PERFORMANCE_THRESHOLD_MS;
        this._options.reportTelemetry?.({
          action: "videoPlayback",
          name: "seek",
          errorCode: success ? void 0 : SEEK_TOO_SLOW,
          error: success ? void 0 : new LeanPlayerError({
            code: SEEK_TOO_SLOW,
            message: `Seek took ${Math.round(seekDuration)}ms (threshold: ${SEEK_PERFORMANCE_THRESHOLD_MS}ms)`
          }),
          duration: seekDuration,
          playbackId: this._playbackSession,
          videoCurrentTime: this._seekTarget,
          success
        });
        this._isSeeking = false;
        this._seekTarget = void 0;
        return true;
      }
      return false;
    }
    // Playback segment tracking - fires every 60s while playing
    _onPlayingSegmentTracking() {
      if (this._segmentTimeoutHandle !== void 0) {
        clearTimeout(this._segmentTimeoutHandle);
      }
      this._lastSegmentStartTime = performance.now();
      this._bufferCount = 0;
      this._segmentTimeoutHandle = setTimeout(() => {
        this._endSegment(
          true
          /* shouldQueueNewSegment */
        );
      }, SEGMENT_DURATION_MS);
    }
    _onPauseSegmentTracking() {
      if (this._segmentTimeoutHandle !== void 0) {
        clearTimeout(this._segmentTimeoutHandle);
        this._segmentTimeoutHandle = void 0;
      }
      this._endSegment(
        false
        /* shouldQueueNewSegment */
      );
    }
    _endSegment(shouldQueueNewSegment) {
      if (this._lastSegmentStartTime >= 0) {
        const duration = performance.now() - this._lastSegmentStartTime;
        const success = this._bufferCount === 0;
        this._options.reportTelemetry?.({
          action: "videoPlayback",
          name: "videoPlaybackSegment",
          errorCode: success ? void 0 : SEGMENT_BUFFER_INTERRUPTION,
          error: success ? void 0 : new LeanPlayerError({
            code: SEGMENT_BUFFER_INTERRUPTION,
            message: `Playback segment interrupted by buffering ${this._bufferCount} times`
          }),
          duration,
          playbackId: this._playbackSession,
          bufferCount: this._bufferCount,
          success
        });
        this._lastSegmentStartTime = -1;
        this._bufferCount = 0;
        if (shouldQueueNewSegment && this._playing) {
          this._onPlayingSegmentTracking();
        }
      }
    }
    async _initializeVideoSource() {
      this._initializationAbortController = new AbortController();
      this._playerBundleLoadStartTime = performance.now();
      let engine;
      try {
        const result = this._options.engineFactory();
        engine = result instanceof Promise ? await result : result;
      } catch (error) {
        this._options.onLoadFailure?.(
          error instanceof LeanPlayerError ? error : new LeanPlayerError({
            code: ENGINE_FACTORY_ERROR,
            message: error instanceof Error ? error.message : String(error)
          })
        );
        return;
      }
      this._playerBundleLoadEndTime = performance.now();
      if (this._initializationAbortController?.signal.aborted) {
        return;
      }
      await this._initializeEngine(engine);
    }
    async _initializeEngine(engine) {
      try {
        if (this._initializationAbortController?.signal.aborted) {
          return;
        }
        this._currentEngine = engine;
        const engineContext = {
          videoElement: this._videoElement,
          ttmlElement: this._ttmlElement,
          videoSource: this._options.videoSource,
          callbacks: {
            onError: (error) => {
              if (!this._initializationAbortController?.signal.aborted) {
                if (!error.feedbackMessage) {
                  error = new LeanPlayerError({
                    code: error.code,
                    message: error.message,
                    feedbackMessage: LeanPlayer_resx_default.playbackError
                  });
                }
                this._handleEngineError(error);
              }
            },
            onReady: () => {
              if (!this._initializationAbortController?.signal.aborted) {
                this._handleEngineReady();
              }
            }
          },
          telemetry: {
            playbackSession: this._playbackSession,
            startTime: this._startTime,
            manifestStartTime: this._manifestStartTime,
            manifestEndTime: this._manifestEndTime,
            playerBundleLoadStartTime: this._playerBundleLoadStartTime,
            playerBundleLoadEndTime: this._playerBundleLoadEndTime,
            reportTelemetry: this._options.reportTelemetry
          }
        };
        await engine.initialize(engineContext);
        if (this._initializationAbortController?.signal.aborted) {
          engine.destroy();
          return;
        }
      } catch (error) {
        if (!this._initializationAbortController?.signal.aborted) {
          this._handleEngineError(
            error instanceof LeanPlayerError ? error : new LeanPlayerError({
              code: ENGINE_INIT_ERROR,
              message: error instanceof Error ? error.message : String(error)
            })
          );
        }
      }
    }
    _handleEngineError(error) {
      if (error.feedbackMessage) {
        const leanPlayerError = error instanceof LeanPlayerError ? error : new LeanPlayerError({
          code: error.code,
          message: error.message,
          feedbackMessage: error.feedbackMessage
        });
        this._setFeedbackFromError(leanPlayerError);
      }
      this._options.onLoadFailure?.(error);
    }
    _handleEngineReady() {
    }
  };
  function createLeanPlayerCore(options) {
    return new LeanPlayerCore(options);
  }

  // shims/utilities-strings.ts
  function format(template, ...args) {
    return template.replace(/\{(\d+)\}/g, (_, i) => String(args[Number(i)]));
  }

  // core/engines/videoElementTrackHelpers.ts
  function getAudioTracksFromVideoElement(videoElement) {
    if (!videoElement) {
      return void 0;
    }
    const audioTracks = videoElement.audioTracks;
    if (!audioTracks) {
      return void 0;
    }
    const tracks = [];
    for (let i = 0; i < audioTracks.length; i++) {
      const track = audioTracks[i];
      tracks.push({
        index: i,
        id: track.id || String(i),
        language: track.language || "",
        label: track.label || track.language || format(LeanPlayer_resx_default.trackLabel, i + 1),
        enabled: track.enabled
      });
    }
    return tracks;
  }
  function getCurrentAudioTrackFromVideoElement(videoElement) {
    if (!videoElement) {
      return void 0;
    }
    const audioTracks = videoElement.audioTracks;
    if (!audioTracks) {
      return void 0;
    }
    for (let i = 0; i < audioTracks.length; i++) {
      if (audioTracks[i].enabled) {
        return i;
      }
    }
    return void 0;
  }
  function setAudioTrackOnVideoElement(videoElement, index) {
    if (!videoElement) {
      return;
    }
    const audioTracks = videoElement.audioTracks;
    if (!audioTracks || index < 0 || index >= audioTracks.length) {
      return;
    }
    for (let i = 0; i < audioTracks.length; i++) {
      audioTracks[i].enabled = i === index;
    }
  }
  function getTextTracksFromVideoElement(videoElement) {
    if (!videoElement) {
      return void 0;
    }
    const textTracks = videoElement.textTracks;
    if (!textTracks) {
      return void 0;
    }
    const tracks = [];
    for (let i = 0; i < textTracks.length; i++) {
      const track = textTracks[i];
      tracks.push({
        index: i,
        id: track.id || String(i),
        language: track.language || "",
        label: track.label || track.language || format(LeanPlayer_resx_default.trackLabel, i + 1),
        kind: track.kind,
        mode: track.mode
      });
    }
    return tracks;
  }
  function getCurrentTextTrackFromVideoElement(videoElement) {
    if (!videoElement) {
      return void 0;
    }
    const textTracks = videoElement.textTracks;
    if (!textTracks) {
      return void 0;
    }
    for (let i = 0; i < textTracks.length; i++) {
      if (textTracks[i].mode === "showing") {
        return i;
      }
    }
    return void 0;
  }
  function setTextTrackOnVideoElement(videoElement, index) {
    if (!videoElement) {
      return;
    }
    const textTracks = videoElement.textTracks;
    if (!textTracks) {
      return;
    }
    for (let i = 0; i < textTracks.length; i++) {
      textTracks[i].mode = "hidden";
    }
    if (index >= 0 && index < textTracks.length) {
      textTracks[index].mode = "showing";
    }
  }

  // core/engines/videoElementErrorHandler.ts
  function setupVideoElementErrorHandler(options) {
    const { context, isDestroyed } = options;
    const videoElement = context.videoElement;
    const handleVideoError = () => {
      if (isDestroyed?.()) {
        return;
      }
      const error = videoElement.error;
      if (!error) {
        return;
      }
      if (error.code === MediaError.MEDIA_ERR_ABORTED) {
        return;
      }
      let feedbackMessage;
      let errorCode;
      switch (error.code) {
        case MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED:
          feedbackMessage = LeanPlayer_resx_default.videoCodecNotSupported;
          errorCode = MEDIA_ERR_SRC_NOT_SUPPORTED;
          break;
        case MediaError.MEDIA_ERR_NETWORK:
          feedbackMessage = LeanPlayer_resx_default.networkError;
          errorCode = MEDIA_ERR_NETWORK;
          break;
        case MediaError.MEDIA_ERR_DECODE:
          feedbackMessage = LeanPlayer_resx_default.decodeError;
          errorCode = MEDIA_ERR_DECODE;
          break;
        default:
          feedbackMessage = LeanPlayer_resx_default.unknownError;
          errorCode = VIDEO_ELEMENT_ERROR;
          break;
      }
      context.callbacks.onError(
        new LeanPlayerError({
          code: errorCode,
          message: error.message || `Video element error: ${error.code}`,
          feedbackMessage
        })
      );
    };
    videoElement.addEventListener("error", handleVideoError);
    return () => {
      videoElement.removeEventListener("error", handleVideoError);
    };
  }

  // core/engines/ProgressiveErrorCodes.ts
  var PROGRESSIVE_NO_URL = "PROGRESSIVE_NO_URL";
  var PROGRESSIVE_INVALID_URL = "PROGRESSIVE_INVALID_URL";
  var PROGRESSIVE_INIT_ERROR = "PROGRESSIVE_INIT_ERROR";

  // core/engines/ProgressivePlaybackEngine.ts
  var ProgressivePlaybackEngine = class {
    constructor(options) {
      __publicField(this, "id", "progressive");
      __publicField(this, "_videoElement");
      __publicField(this, "_options");
      __publicField(this, "_destroyed", false);
      __publicField(this, "_cleanupErrorHandler");
      this._options = options;
    }
    async initialize(context) {
      this._videoElement = context.videoElement;
      this._cleanupErrorHandler = setupVideoElementErrorHandler({
        context,
        engineId: this.id,
        isDestroyed: () => this._destroyed
      });
      try {
        const videoElement = context.videoElement;
        const result = this._options.getDownloadUrl(context.videoSource.id);
        const downloadUrl = typeof result === "string" ? result : await result;
        if (this._destroyed) {
          return;
        }
        if (!downloadUrl) {
          context.callbacks.onError(
            new LeanPlayerError({
              code: PROGRESSIVE_NO_URL,
              message: "Failed to get download URL"
            })
          );
          return;
        }
        if (!isValidVideoUrl(downloadUrl)) {
          context.callbacks.onError(
            new LeanPlayerError({
              code: PROGRESSIVE_INVALID_URL,
              message: "Invalid download URL"
            })
          );
          return;
        }
        const crossOrigin = this._options.getCrossOrigin?.(downloadUrl);
        if (crossOrigin) {
          videoElement.crossOrigin = crossOrigin;
        }
        videoElement.src = downloadUrl;
        videoElement.currentTime = videoStart;
        videoElement.load();
        context.callbacks.onReady();
      } catch (error) {
        context.callbacks.onError(
          error instanceof LeanPlayerError ? error : new LeanPlayerError({
            code: PROGRESSIVE_INIT_ERROR,
            message: error instanceof Error ? error.message : String(error)
          })
        );
      }
    }
    getAudioTracks() {
      return getAudioTracksFromVideoElement(this._videoElement);
    }
    getCurrentAudioTrack() {
      return getCurrentAudioTrackFromVideoElement(this._videoElement);
    }
    setAudioTrack(index) {
      setAudioTrackOnVideoElement(this._videoElement, index);
    }
    getTextTracks() {
      return getTextTracksFromVideoElement(this._videoElement);
    }
    getCurrentTextTrack() {
      return getCurrentTextTrackFromVideoElement(this._videoElement);
    }
    setTextTrack(index) {
      setTextTrackOnVideoElement(this._videoElement, index);
    }
    getQualityLevels() {
      return void 0;
    }
    getCurrentQualityLevel() {
      return void 0;
    }
    setQualityLevel() {
    }
    isAutoQualityEnabled() {
      return void 0;
    }
    setAutoQuality() {
    }
    destroy() {
      this._destroyed = true;
      if (this._cleanupErrorHandler) {
        this._cleanupErrorHandler();
        this._cleanupErrorHandler = void 0;
      }
      this._videoElement = void 0;
    }
  };

  // core/engines/progressivePlaybackEngineDefinition.ts
  var progressivePlaybackEngineDefinition = {
    id: "progressive",
    canPlay: () => true,
    factory: (options) => new ProgressivePlaybackEngine(options)
  };

  // core/engines/DashlingPlaybackEngine.ts
  init_dashling();
  init_EventGroup();

  // core/engines/DashlingErrorCodes.ts
  var DASHLING_NO_MANIFEST = "DASHLING_NO_MANIFEST";
  var DASHLING_INVALID_URL = "DASHLING_INVALID_URL";
  var DASHLING_INIT_ERROR = "DASHLING_INIT_ERROR";
  var DASHLING_PLAYBACK_ERROR = "DASHLING_PLAYBACK_ERROR";

  // core/engines/getMaxQualityIndexForDimensions.ts
  function getMaxQualityIndexForDimensions(qualities, dimensions) {
    let bestIndex;
    let bestHeight = Infinity;
    for (let i = 0; i < qualities.length; i++) {
      const h = qualities[i].height;
      if (h >= dimensions.height && h < bestHeight) {
        bestHeight = h;
        bestIndex = i;
      }
    }
    return bestIndex;
  }

  // core/engines/DashlingPlaybackEngine.ts
  init_Settings();
  var HTTP_STATUS_NOT_FOUND = 404;
  var DashlingPlaybackEngine = class {
    constructor(options) {
      __publicField(this, "id", "dashling");
      __publicField(this, "_dashling");
      __publicField(this, "_videoElement");
      __publicField(this, "_context");
      __publicField(this, "_destroyed", false);
      __publicField(this, "_ready", false);
      __publicField(this, "_events");
      __publicField(this, "_options");
      __publicField(this, "_cleanupErrorHandler");
      __publicField(this, "_monitor");
      __publicField(this, "_handleSessionStateChange", (ev) => {
        if (!this._context || this._destroyed) {
          return;
        }
        switch (ev.state) {
          case 7 /* playing */:
          case 8 /* paused */:
          case 6 /* buffering */:
            if (!this._destroyed && !this._ready) {
              this._ready = true;
              this._context.callbacks.onReady();
              if (this._dashling && this._options.onVideoLoad) {
                this._options.onVideoLoad(this._dashling.settings);
              }
            }
            break;
          case -1 /* error */:
          case -2 /* disconnected */:
            this._context.callbacks.onError(
              new LeanPlayerError({
                code: ev.errorType || DASHLING_PLAYBACK_ERROR,
                message: ev.errorMessage ? String(ev.errorMessage) : "Dashling playback error",
                feedbackMessage: this._mapErrorToFeedback(ev.errorType, ev.httpStatus)
              })
            );
            break;
          case 2 /* manifestFetched */:
            if (this._dashling && this._options.dimensions) {
              const videoStream = this._dashling.settings.manifest?.streams.video?.[0];
              if (videoStream && videoStream.qualities) {
                const maxIndex = getMaxQualityIndexForDimensions(
                  videoStream.qualities,
                  this._options.dimensions
                );
                if (maxIndex !== void 0) {
                  this._dashling.settings.abrLimitQuality = {
                    ...this._dashling.settings.abrLimitQuality || {},
                    video: maxIndex
                  };
                }
              }
            }
            break;
          default:
            break;
        }
      });
      this._options = options;
    }
    async initialize(context) {
      this._context = context;
      this._videoElement = context.videoElement;
      this._events = new EventGroup(this);
      this._cleanupErrorHandler = setupVideoElementErrorHandler({
        context,
        engineId: this.id,
        isDestroyed: () => this._destroyed
      });
      try {
        const manifestUrlResult = this._options.getManifestUrl(context.videoSource.id);
        const manifestUrl = typeof manifestUrlResult === "string" ? manifestUrlResult : await manifestUrlResult;
        if (this._destroyed) {
          return;
        }
        if (!manifestUrl) {
          context.callbacks.onError(
            new LeanPlayerError({
              code: DASHLING_NO_MANIFEST,
              message: "Failed to get manifest URL"
            })
          );
          return;
        }
        if (!isValidVideoUrl(manifestUrl)) {
          context.callbacks.onError(
            new LeanPlayerError({
              code: DASHLING_INVALID_URL,
              message: "Invalid manifest URL"
            })
          );
          return;
        }
        let resolvedTargetQuality;
        if (this._options.targetQuality) {
          performance.mark("videoTargetQualityWaitStart");
          resolvedTargetQuality = this._options.targetQuality instanceof Promise ? await this._options.targetQuality : this._options.targetQuality;
          performance.mark("videoTargetQualityWaitEnd");
          performance.measure(
            "videoTargetQualityWait",
            "videoTargetQualityWaitStart",
            "videoTargetQualityWaitEnd"
          );
        }
        if (this._destroyed) {
          return;
        }
        const settings = {
          startTime: videoStart,
          isABREnabled: this._options.isABREnabled,
          logToConsole: !!this._options.logLevel && this._options.logLevel > 0,
          shouldAutoPlay: false
        };
        if (this._options.safeBufferSeconds !== void 0) {
          settings.safeBufferSeconds = this._options.safeBufferSeconds;
        }
        if (this._options.getRequestParametersAsync !== void 0) {
          settings.getRequestParametersAsync = this._options.getRequestParametersAsync;
        }
        if (this._options.fetchRequestAsync !== void 0) {
          settings.fetchRequestAsync = this._options.fetchRequestAsync;
        }
        if (resolvedTargetQuality !== void 0) {
          settings.targetQuality = resolvedTargetQuality;
        }
        if (this._options.publishResponseMetaData !== void 0) {
          settings.publishResponseMetaData = this._options.publishResponseMetaData;
        }
        const dashling = new Dashling(settings);
        this._dashling = dashling;
        this._events.on(dashling, "sessionStateChange", this._handleSessionStateChange);
        dashling.load(context.videoElement, manifestUrl);
        if (this._options.monitorHostElement) {
          const hostElement = this._options.monitorHostElement;
          void Promise.all([
            Promise.resolve().then(() => (init_dashling(), dashling_exports)),
            Promise.resolve().then(() => (init_empty(), empty_exports))
          ]).then(([dashlingModule]) => {
            if (this._destroyed) {
              return;
            }
            const monitor = new dashlingModule.DashlingMonitor();
            this._monitor = monitor;
            monitor.attachTo(hostElement);
            monitor.observe(dashling, context.videoElement);
            monitor.setVisibility(true);
          });
        }
      } catch (error) {
        this._context?.callbacks.onError(
          error instanceof LeanPlayerError ? error : new LeanPlayerError({
            code: DASHLING_INIT_ERROR,
            message: error instanceof Error ? error.message : String(error)
          })
        );
      }
    }
    getAudioTracks() {
      if (!this._dashling) {
        return void 0;
      }
      const audioTracks = this._dashling.getAvailableAudioTracks();
      if (!audioTracks || audioTracks.length === 0) {
        return void 0;
      }
      const currentIndex = this._dashling.getCurrentAudioTrack();
      return audioTracks.map((track, index) => ({
        index,
        id: track.adaptationSetId || String(index),
        language: track.lang || "",
        label: track.label || track.lang || format(LeanPlayer_resx_default.trackLabel, index + 1),
        enabled: index === currentIndex
      }));
    }
    getCurrentAudioTrack() {
      if (!this._dashling) {
        return void 0;
      }
      return this._dashling.getCurrentAudioTrack();
    }
    setAudioTrack(index) {
      this._dashling?.switchAudioTrack(index);
    }
    getTextTracks() {
      return getTextTracksFromVideoElement(this._videoElement);
    }
    getCurrentTextTrack() {
      return getCurrentTextTrackFromVideoElement(this._videoElement);
    }
    setTextTrack(index) {
      setTextTrackOnVideoElement(this._videoElement, index);
    }
    getQualityLevels() {
      if (!this._dashling || !this._dashling.settings.manifest) {
        return void 0;
      }
      const videoStream = this._dashling.settings.manifest.streams.video?.[0];
      if (!videoStream || !videoStream.qualities) {
        return void 0;
      }
      return videoStream.qualities.map((quality, index) => ({
        index,
        height: quality.height,
        width: quality.width,
        bitrate: quality.bandwidth,
        label: `${quality.height}p${quality.height >= 720 ? " HD" : ""}`
      }));
    }
    getCurrentQualityLevel() {
      if (!this._dashling) {
        return void 0;
      }
      return this._dashling.getPlayingQuality("video");
    }
    setQualityLevel(index, disableAuto = true) {
      if (!this._dashling) {
        return;
      }
      if (disableAuto) {
        this._dashling.settings.isABREnabled = false;
      }
      this._dashling.settings.targetQuality = {
        video: index,
        audio: this._dashling.settings.targetQuality.audio ?? 0
      };
      this._dashling.resetStreams();
    }
    isAutoQualityEnabled() {
      if (!this._dashling) {
        return void 0;
      }
      return this._dashling.settings.isABREnabled;
    }
    setAutoQuality(enabled) {
      if (!this._dashling) {
        return;
      }
      this._dashling.settings.isABREnabled = enabled;
    }
    destroy() {
      this._destroyed = true;
      if (this._cleanupErrorHandler) {
        this._cleanupErrorHandler();
        this._cleanupErrorHandler = void 0;
      }
      if (this._events) {
        this._events.dispose();
      }
      if (this._monitor) {
        this._monitor.dispose();
        this._monitor = void 0;
      }
      if (this._dashling) {
        this._dashling.dispose();
        this._dashling = void 0;
      }
      this._videoElement = void 0;
      this._context = void 0;
    }
    _mapErrorToFeedback(errorType, httpStatus) {
      if (httpStatus === HTTP_STATUS_NOT_FOUND) {
        return LeanPlayer_resx_default.videoUnavailable;
      }
      switch (errorType) {
        case "networkDisconnected":
          return LeanPlayer_resx_default.networkError;
        default:
          return LeanPlayer_resx_default.playbackError;
      }
    }
  };

  // core/engines/mediaSourceUtils.ts
  function supportsMediaSource() {
    return typeof window !== "undefined" && "MediaSource" in window;
  }

  // core/engines/dashlingPlaybackEngineDefinition.ts
  var dashlingPlaybackEngineDefinition = {
    id: "dashling",
    canPlay: () => supportsMediaSource(),
    factory: (options) => new DashlingPlaybackEngine(options)
  };
  return __toCommonJS(index_exports);
})();
