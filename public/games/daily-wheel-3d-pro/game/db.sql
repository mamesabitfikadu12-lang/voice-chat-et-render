CREATE TABLE `dailywheel_user` (
  `id` int(10) UNSIGNED NOT NULL,
  `uid` int(10) UNSIGNED NOT NULL,
  `win` decimal(30,8) NOT NULL,
  `multi` decimal(3,1) NOT NULL,
  `wheel` smallint(3) NOT NULL,
  `gid` varchar(15) NOT NULL,
  `created` date NOT NULL DEFAULT current_timestamp(),
  `week_round` smallint(3) NOT NULL DEFAULT 1,
  `collected` tinyint(1) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_general_ci;

ALTER TABLE `dailywheel_user`
  ADD PRIMARY KEY (`id`),
  ADD KEY `uid` (`uid`),
  ADD KEY `gid` (`gid`),
  ADD KEY `collected` (`collected`),
  ADD KEY `week_round` (`week_round`),
  ADD KEY `created` (`created`);

ALTER TABLE `dailywheel_user`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=1;