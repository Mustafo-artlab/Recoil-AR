'use strict';

(() => {
    const AdManager = {
        config: {
            // Yandex haqiqiy mukofotli reklama ID (Interstitial/Banner chiqqach pastga qo'shasiz)
            yandex: {
                rewardedId: 'R-M-20731353-1',
                interstitialId: '',
                bannerId: ''
            },
            // Google AdMob zaxira ID (Rewarded uchun hozircha rasmiy test ID, keyin haqiqiysini qo'yasiz)
            admob: {
                appId: 'ca-app-pub-4488753318628158~8961471851',
                bannerId: 'ca-app-pub-4488753318628158/7843831308',
                rewardedId: 'ca-app-pub-3940256099942544/5224354917',
                interstitialId: 'ca-app-pub-3940256099942544/1033173712'
            }
        },

        // O'zbekiston va MDH da avval Yandex, boshqa davlatlarda avval AdMob sinab ko'riladi
        preferYandex() {
            const tz = (Intl.DateTimeFormat().resolvedOptions().timeZone || '').toLowerCase();
            return /tashkent|samarkand|moscow|almaty|dushanbe|bishkek/.test(tz);
        },

        // Mukofotli (+120 o'q) reklamani ishga tushirish
        showRewarded() {
            if (window.AndroidAds && typeof window.AndroidAds.showRewardedSmart === 'function') {
                window.AndroidAds.showRewardedSmart(
                    this.config.yandex.rewardedId,
                    this.config.admob.rewardedId,
                    this.preferYandex()
                );
                return true;
            }
            if (window.AndroidAds && typeof window.AndroidAds.showRewarded === 'function') {
                window.AndroidAds.showRewarded();
                return true;
            }
            return false;
        }
    };

    window.AdManager = AdManager;
})();
